/**
 * Outlet Menu Version Routes
 * API endpoints for outlet-level menu version management and overrides
 * Part of D-003 Brand-Level Menu Manager feature
 */

import type { FastifyInstance, FastifyRequest } from 'fastify';
import { withTenant, sql, getPool } from '@pos/db/client';
import { 
  ApplyVersionSchema, 
  CreateOverrideSchema 
} from '@pos/validators/api/menu';
import { randomUUID } from 'crypto';
import { detectOrphanedOverrides } from '../../utils/conflict-detector';
import { calculateDiff } from '../../utils/menu-diff-calculator';
import { writeAuditLog } from '@pos/auth';
import { getRedis } from '../../redis';
import type { Server } from 'socket.io';

interface AuthUser {
  tenantId: string;
  id: string;
  roleKeys: string[];
  outletScope: string;
}

export default async function outletMenuVersionsRoutes(fastify: FastifyInstance) {
  const io: Server = (fastify as any).io;
  const redis = getRedis();
  const pool = getPool();

  // GET /outlets/:outletId/menu/available-versions - List available menu versions
  fastify.get('/:outletId/menu/available-versions', async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;
    const { outletId } = (request as any).params;

    // Check role authorization
    if (!roleKeys.includes('outlet_manager') && !roleKeys.includes('owner') && !roleKeys.includes('brand_hq')) {
      throw { statusCode: 403, message: 'Insufficient permissions. Requires outlet_manager, owner, or brand_hq role.' };
    }

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      // Get outlet's brand_id and current_menu_version_id
      const outletResult = await db.execute(sql`
        SELECT brand_id, current_menu_version_id
        FROM outlets
        WHERE id = ${outletId} AND tenant_id = ${tenantId}
      `);

      if (outletResult.rows.length === 0) {
        throw { statusCode: 404, message: 'Outlet not found' };
      }

      const outlet = outletResult.rows[0] as any;

      // Get all published versions for this brand
      const versionsResult = await db.execute(sql`
        SELECT 
          id,
          version_number,
          label,
          published_at,
          published_by,
          is_active,
          u.name as published_by_name
        FROM menu_versions mv
        LEFT JOIN users u ON mv.published_by = u.id AND u.tenant_id = ${tenantId}
        WHERE mv.brand_id = ${outlet.brand_id} 
          AND mv.status = 'published'
          AND mv.tenant_id = ${tenantId}
        ORDER BY mv.version_number DESC
      `);

      const versions = (versionsResult.rows as any[]).map((v) => ({
        ...v,
        is_current: v.id === outlet.current_menu_version_id,
      }));

      return { data: versions };
    });
  });

  // POST /outlets/:outletId/menu/apply-version - Apply a menu version to outlet
  fastify.post('/:outletId/menu/apply-version', async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;
    const { outletId } = (request as any).params;
    const body = ApplyVersionSchema.parse(request.body);

    // Check role authorization
    if (!roleKeys.includes('outlet_manager') && !roleKeys.includes('owner')) {
      throw { statusCode: 403, message: 'Insufficient permissions. Requires outlet_manager or owner role.' };
    }

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      // Get outlet's brand_id and current version
      const outletResult = await db.execute(sql`
        SELECT brand_id, current_menu_version_id
        FROM outlets
        WHERE id = ${outletId} AND tenant_id = ${tenantId}
      `);

      if (outletResult.rows.length === 0) {
        throw { statusCode: 404, message: 'Outlet not found' };
      }

      const outlet = outletResult.rows[0] as any;

      // Verify version belongs to outlet's brand
      const versionResult = await db.execute(sql`
        SELECT id, brand_id, version_number, label, snapshot_json
        FROM menu_versions
        WHERE id = ${body.versionId} AND status = 'published' AND tenant_id = ${tenantId}
      `);

      if (versionResult.rows.length === 0) {
        throw { statusCode: 404, message: 'Menu version not found or not published' };
      }

      const newVersion = versionResult.rows[0] as any;

      if (newVersion.brand_id !== outlet.brand_id) {
        throw { statusCode: 400, message: 'Menu version does not belong to outlet\'s brand' };
      }

      // Get current version snapshot if exists
      let currentSnapshot = null;
      let diff = null;
      if (outlet.current_menu_version_id) {
        const currentVersionResult = await db.execute(sql`
          SELECT snapshot_json
          FROM menu_versions
          WHERE id = ${outlet.current_menu_version_id} AND tenant_id = ${tenantId}
        `);
        if (currentVersionResult.rows.length > 0) {
          currentSnapshot = (currentVersionResult.rows[0] as any).snapshot_json;
          // Calculate diff
          diff = calculateDiff(currentSnapshot, newVersion.snapshot_json);
        }
      }

      // Get existing overrides for this outlet
      const overridesResult = await db.execute(sql`
        SELECT 
          id,
          menu_item_id,
          variant_id,
          override_price_pkr,
          is_available
        FROM outlet_menu_overrides
        WHERE outlet_id = ${outletId} AND tenant_id = ${tenantId}
      `);

      const existingOverrides = overridesResult.rows as any[];

      // Detect orphaned overrides
      const orphanedOverrides = detectOrphanedOverrides(
        currentSnapshot,
        newVersion.snapshot_json,
        existingOverrides
      );

      // Delete orphaned overrides
      if (orphanedOverrides.length > 0) {
        const orphanedIds = orphanedOverrides.map((o) => o.overrideId);
        await db.execute(sql`
          DELETE FROM outlet_menu_overrides
          WHERE id = ANY(${orphanedIds}::uuid[]) AND tenant_id = ${tenantId}
        `);
      }

      // Update outlet's current_menu_version_id
      await db.execute(sql`
        UPDATE outlets
        SET current_menu_version_id = ${body.versionId}, updated_at = now()
        WHERE id = ${outletId} AND tenant_id = ${tenantId}
      `);

      // Mark notification as read if exists
      await db.execute(sql`
        UPDATE notifications
        SET is_read = true, updated_at = now()
        WHERE outlet_id = ${outletId}
          AND type = 'menu_version_available'
          AND data->>'versionId' = ${body.versionId}
          AND tenant_id = ${tenantId}
      `);

      // Audit log
      await writeAuditLog(pool, {
        tenant_id: tenantId,
        actor_type: 'user',
        actor_id: userId,
        module: 'menu',
        action: 'menu:version:apply',
        resource_type: 'outlet',
        resource_id: outletId,
        metadata: {
          versionId: body.versionId,
          versionNumber: newVersion.version_number,
          orphanedOverridesCount: orphanedOverrides.length,
        },
      });

      // Invalidate Redis cache for outlet menu
      await redis.del(`menu:outlet:${outletId}:active`);

      // Emit WebSocket event to outlet devices
      io.to(`ns:outlet:${outletId}`).emit('menu:updated', {
        id: randomUUID(),
        type: 'menu:updated',
        emitted_at: new Date().toISOString(),
        version: 1,
        tenant_id: tenantId,
        outlet_id: outletId,
        payload: {
          version_id: body.versionId,
          version_number: newVersion.version_number,
          label: newVersion.label,
          orphaned_overrides_count: orphanedOverrides.length,
        },
      });

      return {
        success: true,
        appliedVersion: {
          id: body.versionId,
          versionNumber: newVersion.version_number,
          label: newVersion.label,
        },
        diff,
        orphanedOverrides: orphanedOverrides.map((o) => ({
          overrideId: o.overrideId,
          itemId: o.menuItemId,
          itemName: o.itemName,
          variantId: o.variantId,
          variantName: o.variantName,
          reason: o.reason,
        })),
      };
    });
  });

  // GET /outlets/:outletId/menu/overrides - List all overrides for outlet
  fastify.get('/:outletId/menu/overrides', async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;
    const { outletId } = (request as any).params;

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      // Verify outlet belongs to tenant
      const outletCheck = await db.execute(sql`
        SELECT id FROM outlets WHERE id = ${outletId} AND tenant_id = ${tenantId}
      `);
      if (outletCheck.rows.length === 0) {
        throw { statusCode: 404, message: 'Outlet not found' };
      }

      const result = await db.execute(sql`
        SELECT 
          omo.id,
          omo.menu_item_id,
          omo.variant_id,
          omo.override_price_pkr,
          omo.is_available,
          omo.updated_at,
          mi.name as item_name,
          iv.name as variant_name
        FROM outlet_menu_overrides omo
        JOIN menu_items mi ON omo.menu_item_id = mi.id AND mi.tenant_id = ${tenantId}
        LEFT JOIN item_variants iv ON omo.variant_id = iv.id AND iv.tenant_id = ${tenantId}
        WHERE omo.outlet_id = ${outletId} AND omo.tenant_id = ${tenantId}
        ORDER BY mi.name, iv.name
      `);

      return { data: result.rows };
    });
  });

  // POST /outlets/:outletId/menu/overrides - Create or update override
  fastify.post('/:outletId/menu/overrides', async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;
    const { outletId } = (request as any).params;
    const body = CreateOverrideSchema.parse(request.body);

    // Check role authorization
    if (!roleKeys.includes('outlet_manager') && !roleKeys.includes('owner')) {
      throw { statusCode: 403, message: 'Insufficient permissions. Requires outlet_manager or owner role.' };
    }

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      // Verify outlet belongs to tenant
      const outletCheck = await db.execute(sql`
        SELECT id FROM outlets WHERE id = ${outletId} AND tenant_id = ${tenantId}
      `);
      if (outletCheck.rows.length === 0) {
        throw { statusCode: 404, message: 'Outlet not found' };
      }

      // Check if override already exists
      const existingResult = await db.execute(sql`
        SELECT id
        FROM outlet_menu_overrides
        WHERE outlet_id = ${outletId}
          AND menu_item_id = ${body.menuItemId}
          AND (variant_id = ${body.variantId ?? null} OR (variant_id IS NULL AND ${body.variantId ?? null} IS NULL))
          AND tenant_id = ${tenantId}
      `);

      let overrideId: string;

      if (existingResult.rows.length > 0) {
        // Update existing override
        overrideId = (existingResult.rows[0] as any).id;
        await db.execute(sql`
          UPDATE outlet_menu_overrides
          SET 
            override_price_pkr = ${body.overridePricePkr ?? null},
            is_available = ${body.isAvailable ?? null},
            updated_at = now()
          WHERE id = ${overrideId} AND tenant_id = ${tenantId}
        `);
      } else {
        // Create new override
        overrideId = randomUUID();
        await db.execute(sql`
          INSERT INTO outlet_menu_overrides (
            id, tenant_id, outlet_id, menu_item_id, variant_id, override_price_pkr, is_available
          ) VALUES (
            ${overrideId},
            ${tenantId},
            ${outletId},
            ${body.menuItemId},
            ${body.variantId ?? null},
            ${body.overridePricePkr ?? null},
            ${body.isAvailable ?? null}
          )
        `);
      }

      // Handle platform pricing if provided
      if (body.platformPrices) {
        for (const [platform, price] of Object.entries(body.platformPrices)) {
          // Check if platform price exists
          const existingPlatformResult = await db.execute(sql`
            SELECT id
            FROM product_platform_prices
            WHERE menu_item_id = ${body.menuItemId}
              AND (variant_id = ${body.variantId ?? null} OR (variant_id IS NULL AND ${body.variantId ?? null} IS NULL))
              AND platform = ${platform}
              AND tenant_id = ${tenantId}
          `);

          if (existingPlatformResult.rows.length > 0) {
            // Update existing platform price
            const platformPriceId = (existingPlatformResult.rows[0] as any).id;
            await db.execute(sql`
              UPDATE product_platform_prices
              SET price_pkr = ${price}, updated_at = now()
              WHERE id = ${platformPriceId} AND tenant_id = ${tenantId}
            `);
          } else {
            // Create new platform price
            const platformPriceId = randomUUID();
            await db.execute(sql`
              INSERT INTO product_platform_prices (
                id, tenant_id, menu_item_id, variant_id, platform, price_pkr
              ) VALUES (
                ${platformPriceId},
                ${tenantId},
                ${body.menuItemId},
                ${body.variantId ?? null},
                ${platform},
                ${price}
              )
            `);
          }
        }
      }

      // Audit log
      await writeAuditLog(pool, {
        tenant_id: tenantId,
        actor_type: 'user',
        actor_id: userId,
        module: 'menu',
        action: 'menu:override:create',
        resource_type: 'outlet_menu_override',
        resource_id: overrideId,
        metadata: {
          outletId,
          menuItemId: body.menuItemId,
          variantId: body.variantId,
          overridePricePkr: body.overridePricePkr,
          isAvailable: body.isAvailable,
          platformPrices: body.platformPrices,
        },
      });

      // Invalidate Redis cache
      await redis.del(`menu:outlet:${outletId}:active`);

      // Emit WebSocket event
      io.to(`ns:outlet:${outletId}`).emit('menu:override:updated', {
        id: randomUUID(),
        type: 'menu:override:updated',
        emitted_at: new Date().toISOString(),
        version: 1,
        tenant_id: tenantId,
        outlet_id: outletId,
        payload: {
          override_id: overrideId,
          menu_item_id: body.menuItemId,
          variant_id: body.variantId,
        },
      });

      reply.code(existingResult.rows.length > 0 ? 200 : 201);
      return { overrideId };
    });
  });

  // DELETE /outlets/:outletId/menu/overrides/:overrideId - Remove override
  fastify.delete('/:outletId/menu/overrides/:overrideId', async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;
    const { outletId, overrideId } = (request as any).params;

    // Check role authorization
    if (!roleKeys.includes('outlet_manager') && !roleKeys.includes('owner')) {
      throw { statusCode: 403, message: 'Insufficient permissions. Requires outlet_manager or owner role.' };
    }

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      // Get override details before deletion
      const overrideResult = await db.execute(sql`
        SELECT menu_item_id, variant_id
        FROM outlet_menu_overrides
        WHERE id = ${overrideId} AND outlet_id = ${outletId} AND tenant_id = ${tenantId}
      `);

      if (overrideResult.rows.length === 0) {
        throw { statusCode: 404, message: 'Override not found' };
      }

      const override = overrideResult.rows[0] as any;

      // Delete override
      await db.execute(sql`
        DELETE FROM outlet_menu_overrides
        WHERE id = ${overrideId} AND tenant_id = ${tenantId}
      `);

      // Audit log
      await writeAuditLog(pool, {
        tenant_id: tenantId,
        actor_type: 'user',
        actor_id: userId,
        module: 'menu',
        action: 'menu:override:delete',
        resource_type: 'outlet_menu_override',
        resource_id: overrideId,
        metadata: {
          outletId,
          menuItemId: override.menu_item_id,
          variantId: override.variant_id,
        },
      });

      // Invalidate Redis cache
      await redis.del(`menu:outlet:${outletId}:active`);

      // Emit WebSocket event
      io.to(`ns:outlet:${outletId}`).emit('menu:override:deleted', {
        id: randomUUID(),
        type: 'menu:override:deleted',
        emitted_at: new Date().toISOString(),
        version: 1,
        tenant_id: tenantId,
        outlet_id: outletId,
        payload: {
          override_id: overrideId,
          menu_item_id: override.menu_item_id,
          variant_id: override.variant_id,
        },
      });

      return { success: true };
    });
  });
}
