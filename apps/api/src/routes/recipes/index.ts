import type { FastifyPluginAsync } from "fastify";
import { getPool } from "@pos/db/client";
import { CreateRecipeWithIngredientsSchema, UpdateRecipeSchema } from "@pos/validators/api/recipes";
import { randomUUID } from "crypto";

const recipesRoutes: FastifyPluginAsync = async (fastify) => {
  // List recipes with ingredient count and search filters
  fastify.get("/", async (request) => {
    const { tenantId } = request.authUser;
    const { menu_item_id, variant_id } = request.query as { menu_item_id?: string; variant_id?: string };
    const pool = getPool();

    let sql = `
      SELECT r.id, r.menu_item_id, r.variant_id, r.name, r.yield_qty, r.yield_unit, r.is_active, r.created_at,
             mi.display_name as menu_item_name,
             (SELECT COUNT(*) FROM recipe_ingredients ri WHERE ri.recipe_id = r.id) as ingredient_count
      FROM recipes r
      LEFT JOIN menu_items mi ON mi.id = r.menu_item_id
      WHERE r.tenant_id = $1
    `;
    const params: any[] = [tenantId];
    let paramIndex = 2;
    if (menu_item_id) {
      sql += ` AND r.menu_item_id = $${paramIndex}`;
      params.push(menu_item_id);
      paramIndex++;
    }
    if (variant_id) {
      sql += ` AND r.variant_id = $${paramIndex}`;
      params.push(variant_id);
      paramIndex++;
    }
    sql += ` ORDER BY r.name`;

    const { rows } = await pool.query(sql, params);
    return { data: rows };
  });

  // Get single recipe with ingredients
  fastify.get("/:id", async (request, reply) => {
    const { tenantId } = request.authUser;
    const { id } = request.params as { id: string };
    const pool = getPool();

    const { rows: recipeRows } = await pool.query(
      `SELECT r.*, mi.display_name as menu_item_name
       FROM recipes r
       LEFT JOIN menu_items mi ON mi.id = r.menu_item_id
       WHERE r.id = $1 AND r.tenant_id = $2`,
      [id, tenantId],
    );
    if (recipeRows.length === 0) return reply.code(404).send({ error: "Recipe not found" });

    const { rows: ingredientRows } = await pool.query(
      `SELECT ri.*, ii.display_name as inventory_item_name, ii.base_unit as inventory_base_unit
       FROM recipe_ingredients ri
       JOIN inventory_items ii ON ii.id = ri.inventory_item_id
       WHERE ri.recipe_id = $1
       ORDER BY ri.sort_order`,
      [id],
    );

    return { data: { ...recipeRows[0], ingredients: ingredientRows } };
  });

  // Create recipe with ingredients
  fastify.post("/", async (request, reply) => {
    const { tenantId } = request.authUser;
    const body = CreateRecipeWithIngredientsSchema.parse(request.body);
    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query("BEGIN");
      const recipeId = randomUUID();
      await client.query(
        `INSERT INTO recipes (id, tenant_id, menu_item_id, variant_id, name, yield_qty, yield_unit)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [recipeId, tenantId, body.menu_item_id ?? null, body.variant_id ?? null, body.name, body.yield_qty, body.yield_unit],
      );

      for (const ing of body.ingredients) {
        await client.query(
          `INSERT INTO recipe_ingredients (id, tenant_id, recipe_id, inventory_item_id, qty, unit, waste_factor_pct, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [randomUUID(), tenantId, recipeId, ing.inventory_item_id, ing.qty, ing.unit, ing.waste_factor_pct, ing.sort_order],
        );
      }

      await client.query("COMMIT");
      return reply.code(201).send({ id: recipeId });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });

  // Update recipe (including ingredients)
  fastify.patch("/:id", async (request, reply) => {
    const { tenantId } = request.authUser;
    const { id } = request.params as { id: string };
    const body = UpdateRecipeSchema.parse(request.body);
    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      // 1. Update recipe fields
      const { rowCount } = await client.query(
        `UPDATE recipes SET
          name = COALESCE($1, name),
          yield_qty = COALESCE($2, yield_qty),
          yield_unit = COALESCE($3, yield_unit),
          is_active = COALESCE($4, is_active),
          menu_item_id = COALESCE($5, menu_item_id),
          variant_id = COALESCE($6, variant_id),
          updated_at = now()
        WHERE id = $7 AND tenant_id = $8`,
        [
          body.name !== undefined ? body.name : null,
          body.yield_qty !== undefined ? body.yield_qty : null,
          body.yield_unit !== undefined ? body.yield_unit : null,
          body.is_active !== undefined ? body.is_active : null,
          body.menu_item_id !== undefined ? body.menu_item_id : null,
          body.variant_id !== undefined ? body.variant_id : null,
          id,
          tenantId
        ],
      );

      if (rowCount === 0) {
        await client.query("ROLLBACK");
        return reply.code(404).send({ error: "Recipe not found" });
      }

      // 2. Update ingredients if supplied
      if (body.ingredients !== undefined) {
        // Delete existing ingredients
        await client.query(`DELETE FROM recipe_ingredients WHERE recipe_id = $1`, [id]);

        // Insert new ones
        for (const ing of body.ingredients) {
          await client.query(
            `INSERT INTO recipe_ingredients (id, tenant_id, recipe_id, inventory_item_id, qty, unit, waste_factor_pct, sort_order)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [
              randomUUID(),
              tenantId,
              id,
              ing.inventory_item_id,
              ing.qty,
              ing.unit,
              ing.waste_factor_pct || 0,
              ing.sort_order || 0
            ],
          );
        }
      }

      await client.query("COMMIT");
      return { success: true };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });

  // Delete recipe (and cascade ingredients)
  fastify.delete("/:id", async (request, reply) => {
    const { tenantId } = request.authUser;
    const { id } = request.params as { id: string };
    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query("BEGIN");
      await client.query(`DELETE FROM recipe_ingredients WHERE recipe_id = $1`, [id]);
      const { rowCount } = await client.query(`DELETE FROM recipes WHERE id = $1 AND tenant_id = $2`, [id, tenantId]);
      if (rowCount === 0) {
        await client.query("ROLLBACK");
        return reply.code(404).send({ error: "Recipe not found" });
      }
      await client.query("COMMIT");
      return { success: true };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  });
};

export default recipesRoutes;
