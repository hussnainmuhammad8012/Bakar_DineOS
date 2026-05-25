/**
 * Brand Menu Version Routes
 * API endpoints for brand-level menu version management
 * Part of D-003 Brand-Level Menu Manager feature
 */

import type { FastifyInstance, FastifyRequest } from 'fastify';
import { withTenant, sql, getPool } from '@pos/db/client';
import { 
  PublishVersionSchema, 
  PushVersionSchema, 
  UpdateDraftMenuSchema 
} from '@pos/validators/api/menu';
import { parseMenuSnapshot } from '../../utils/menu-parser';
import { prettyPrintMenu } from '../../utils/menu-pretty-printer';
import { randomUUID } from 'crypto';
import { createHash } from 'crypto';
import { writeAuditLog } from '@pos/auth';
import { getRedis } from '../../redis';
import type { Server } from 'socket.io';
import {
  getBrandVersionListCache,
  setBrandVersionListCache,
  invalidateBrandMenuCache,
} from '../../utils/menu-cache';


interface AuthUser {
  tenantId: string;
  id: string;
  roleKeys: string[];
  outletScope: string;
}

export default async function menuVersionsRoutes(fastify: FastifyInstance) {
  const io: Server = (fastify as any).io;
  const redis = getRedis();
  const pool = getPool();
  // GET /brands/:brandId/menu/versions - List all menu versions for a brand
  fastify.get('/:brandId/menu/versions', async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;
    const { brandId } = (request as any).params;

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const brandCheck = await db.execute(sql`
        SELECT id FROM brands WHERE id = ${brandId} AND tenant_id = ${tenantId}
      `);
      if (brandCheck.rows.length === 0) {
        throw { statusCode: 404, message: 'Brand not found' };
      }

      const result = await db.execute(sql`
        SELECT 
          id,
          brand_id,
          version_number,
          label,
          status,
          snapshot_hash,
          published_at,
          published_by,
          is_active,
          created_at,
          updated_at
        FROM menu_versions
        WHERE brand_id = ${brandId} AND tenant_id = ${tenantId}
        ORDER BY version_number DESC
      `);

      return { data: result.rows };
    });
  });

  // GET /brands/:brandId/menu/versions/:versionId - Get specific menu version
  fastify.get('/:brandId/menu/versions/:versionId', async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;
    const { brandId, versionId } = (request as any).params;

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const brandCheck = await db.execute(sql`
        SELECT id FROM brands WHERE id = ${brandId} AND tenant_id = ${tenantId}
      `);
      if (brandCheck.rows.length === 0) {
        throw { statusCode: 404, message: 'Brand not found' };
      }

      const result = await db.execute(sql`
        SELECT 
          id,
          brand_id,
          version_number,
          label,
          status,
          snapshot_json,
          snapshot_hash,
          published_at,
          published_by,
          is_active,
          created_at,
          updated_at
        FROM menu_versions
        WHERE id = ${versionId} AND brand_id = ${brandId} AND tenant_id = ${tenantId}
      `);

      if (result.rows.length === 0) {
        throw { statusCode: 404, message: 'Menu version not found' };
      }

      return { data: result.rows[0] };
    });
  });

  // GET /brands/:brandId/menu/draft - Get current draft menu
  fastify.get('/:brandId/menu/draft', async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;
    const { brandId } = (request as any).params;

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const brandCheck = await db.execute(sql`
        SELECT id FROM brands WHERE id = ${brandId} AND tenant_id = ${tenantId}
      `);
      if (brandCheck.rows.length === 0) {
        throw { statusCode: 404, message: 'Brand not found' };
      }

      const result = await db.execute(sql`
        SELECT 
          id,
          brand_id,
          version_number,
          label,
          status,
          snapshot_json,
          created_at,
          updated_at
        FROM menu_versions
        WHERE brand_id = ${brandId} AND status = 'draft' AND tenant_id = ${tenantId}
        LIMIT 1
      `);

      if (result.rows.length === 0) {
        // Create a new draft if none exists
        const draftId = randomUUID();
        const emptySnapshot = {
          categories: [],
          items: [],
          variants: [],
          modifierGroups: [],
          modifiers: [],
          itemModifierGroups: [],
        };

        await db.execute(sql`
          INSERT INTO menu_versions (
            id, tenant_id, brand_id, version_number, status, snapshot_json
          ) VALUES (
            ${draftId}, ${tenantId}, ${brandId}, 0, 'draft', ${JSON.stringify(emptySnapshot)}::jsonb
          )
        `);

        const newDraft = await db.execute(sql`
          SELECT 
            id,
            brand_id,
            version_number,
            label,
            status,
            snapshot_json,
            created_at,
            updated_at
          FROM menu_versions
          WHERE id = ${draftId} AND tenant_id = ${tenantId}
        `);

        return { data: newDraft.rows[0] };
      }

      return { data: result.rows[0] };
    });
  });

  // PUT /brands/:brandId/menu/draft - Update draft menu
  fastify.put('/:brandId/menu/draft', async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;
    const { brandId } = (request as any).params;
    const body = UpdateDraftMenuSchema.parse(request.body);

    // Check role authorization
    if (!roleKeys.includes('brand_hq') && !roleKeys.includes('owner')) {
      throw { statusCode: 403, message: 'Insufficient permissions. Requires brand_hq or owner role.' };
    }

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const brandCheck = await db.execute(sql`
        SELECT id FROM brands WHERE id = ${brandId} AND tenant_id = ${tenantId}
      `);
      if (brandCheck.rows.length === 0) {
        throw { statusCode: 404, message: 'Brand not found' };
      }

      // Get current draft
      const draftResult = await db.execute(sql`
        SELECT id, snapshot_json
        FROM menu_versions
        WHERE brand_id = ${brandId} AND status = 'draft' AND tenant_id = ${tenantId}
        LIMIT 1
      `);

      if (draftResult.rows.length === 0) {
        throw { statusCode: 404, message: 'Draft menu not found' };
      }

      const draft = draftResult.rows[0] as any;
      const currentSnapshot = draft.snapshot_json;

      // Merge updates into current snapshot
      const updatedSnapshot = {
        categories: body.categories || currentSnapshot.categories || [],
        items: body.items || currentSnapshot.items || [],
        variants: body.variants || currentSnapshot.variants || [],
        modifierGroups: body.modifierGroups || currentSnapshot.modifierGroups || [],
        modifiers: body.modifiers || currentSnapshot.modifiers || [],
        itemModifierGroups: currentSnapshot.itemModifierGroups || [],
      };

      // Update draft
      await db.execute(sql`
        UPDATE menu_versions
        SET 
          snapshot_json = ${JSON.stringify(updatedSnapshot)}::jsonb,
          updated_at = now()
        WHERE id = ${draft.id} AND tenant_id = ${tenantId}
      `);

      return { success: true, draftId: draft.id };
    });
  });

  // POST /brands/:brandId/menu/versions - Publish new menu version
  fastify.post('/:brandId/menu/versions', async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;
    const { brandId } = (request as any).params;
    const body = PublishVersionSchema.parse(request.body);

    // Check role authorization
    if (!roleKeys.includes('brand_hq') && !roleKeys.includes('owner')) {
      throw { statusCode: 403, message: 'Insufficient permissions. Requires brand_hq or owner role.' };
    }

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const brandCheck = await db.execute(sql`
        SELECT id FROM brands WHERE id = ${brandId} AND tenant_id = ${tenantId}
      `);
      if (brandCheck.rows.length === 0) {
        throw { statusCode: 404, message: 'Brand not found' };
      }

      // Get current draft
      const draftResult = await db.execute(sql`
        SELECT id, snapshot_json, version_number
        FROM menu_versions
        WHERE brand_id = ${brandId} AND status = 'draft' AND tenant_id = ${tenantId}
        LIMIT 1
      `);

      if (draftResult.rows.length === 0) {
        throw { statusCode: 404, message: 'No draft menu found to publish' };
      }

      const draft = draftResult.rows[0] as any;
      const snapshotJson = JSON.stringify(draft.snapshot_json);

      // Validate menu snapshot
      const parseResult = parseMenuSnapshot(snapshotJson);
      if (!parseResult.success) {
        throw { 
          statusCode: 400, 
          message: 'Menu validation failed', 
          errors: parseResult.errors 
        };
      }

      // Compute snapshot hash
      const snapshotHash = createHash('sha256').update(snapshotJson).digest('hex');

      // Get next version number
      const maxVersionResult = await db.execute(sql`
        SELECT COALESCE(MAX(version_number), 0) as max_version
        FROM menu_versions
        WHERE brand_id = ${brandId} AND status = 'published' AND tenant_id = ${tenantId}
      `);
      const nextVersion = ((maxVersionResult.rows[0] as any).max_version || 0) + 1;

      // Mark all previous versions as inactive
      await db.execute(sql`
        UPDATE menu_versions
        SET is_active = false
        WHERE brand_id = ${brandId} AND status = 'published' AND tenant_id = ${tenantId}
      `);

      // Update draft to published
      await db.execute(sql`
        UPDATE menu_versions
        SET 
          status = 'published',
          version_number = ${nextVersion},
          label = ${body.label || `Version ${nextVersion}`},
          snapshot_hash = ${snapshotHash},
          published_at = now(),
          published_by = ${userId},
          is_active = true,
          updated_at = now()
        WHERE id = ${draft.id} AND tenant_id = ${tenantId}
      `);

      // Audit log
      await writeAuditLog(pool, {
        tenant_id: tenantId,
        actor_type: 'user',
        actor_id: userId,
        module: 'menu',
        action: 'menu:version:publish',
        resource_type: 'menu_version',
        resource_id: draft.id,
        metadata: { brandId, versionNumber: nextVersion, label: body.label },
      });

      // Invalidate Redis cache for brand menu
      await redis.del(`menu:brand:${brandId}:active`);
      await redis.del(`menu:brand:${brandId}:versions`);

      // Emit WebSocket event to tenant namespace
      io.to(`ns:tenant:${tenantId}`).emit('menu:published', {
        id: randomUUID(),
        type: 'menu:published',
        emitted_at: new Date().toISOString(),
        version: 1,
        tenant_id: tenantId,
        payload: {
          brand_id: brandId,
          version_id: draft.id,
          version_number: nextVersion,
          label: body.label || `Version ${nextVersion}`,
          snapshot_hash: snapshotHash,
        },
      });

      reply.code(201);
      return { 
        versionId: draft.id, 
        versionNumber: nextVersion,
        snapshotHash 
      };
    });
  });

  // POST /brands/:brandId/menu/versions/:versionId/push - Push version to outlets
  fastify.post('/:brandId/menu/versions/:versionId/push', async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;
    const { brandId, versionId } = (request as any).params;
    const body = PushVersionSchema.parse(request.body);

    // Check role authorization
    if (!roleKeys.includes('brand_hq') && !roleKeys.includes('owner')) {
      throw { statusCode: 403, message: 'Insufficient permissions. Requires brand_hq or owner role.' };
    }

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const brandCheck = await db.execute(sql`
        SELECT id FROM brands WHERE id = ${brandId} AND tenant_id = ${tenantId}
      `);
      if (brandCheck.rows.length === 0) {
        throw { statusCode: 404, message: 'Brand not found' };
      }

      // Verify version exists and belongs to brand
      const versionResult = await db.execute(sql`
        SELECT id, version_number, label
        FROM menu_versions
        WHERE id = ${versionId} AND brand_id = ${brandId} AND status = 'published' AND tenant_id = ${tenantId}
      `);

      if (versionResult.rows.length === 0) {
        throw { statusCode: 404, message: 'Menu version not found or not published' };
      }

      const version = versionResult.rows[0] as any;

      // Verify all outlets belong to the brand
      const outletsResult = await db.execute(sql`
        SELECT id, brand_id
        FROM outlets
        WHERE id = ANY(${body.outletIds}::uuid[]) AND tenant_id = ${tenantId}
      `);

      const invalidOutlets = (outletsResult.rows as any[]).filter(
        (outlet) => outlet.brand_id !== brandId
      );

      if (invalidOutlets.length > 0) {
        throw { 
          statusCode: 400, 
          message: 'Some outlets do not belong to this brand',
          invalidOutletIds: invalidOutlets.map((o) => o.id)
        };
      }

      // Create notifications for each outlet
      for (const outletId of body.outletIds) {
        const notificationId = randomUUID();
        await db.execute(sql`
          INSERT INTO notifications (
            id, tenant_id, user_id, outlet_id, type, title, message, data, is_read
          ) VALUES (
            ${notificationId},
            ${tenantId},
            NULL,
            ${outletId},
            'menu_version_available',
            'New Menu Version Available',
            ${`Version ${version.version_number}: ${version.label || 'Untitled'} is now available`},
            ${JSON.stringify({ versionId, versionNumber: version.version_number, label: version.label })}::jsonb,
            false
          )
        `);

        // Emit WebSocket event to outlet namespace
        io.to(`ns:outlet:${outletId}`).emit('menu:version_available', {
          id: randomUUID(),
          type: 'menu:version_available',
          emitted_at: new Date().toISOString(),
          version: 1,
          tenant_id: tenantId,
          outlet_id: outletId,
          payload: {
            version_id: versionId,
            version_number: version.version_number,
            label: version.label,
            brand_id: brandId,
          },
        });
      }

      // Audit log
      await writeAuditLog(pool, {
        tenant_id: tenantId,
        actor_type: 'user',
        actor_id: userId,
        module: 'menu',
        action: 'menu:version:push',
        resource_type: 'menu_version',
        resource_id: versionId,
        metadata: { 
          brandId, 
          versionNumber: version.version_number, 
          outletIds: body.outletIds,
          outletCount: body.outletIds.length 
        },
      });

      return { 
        success: true, 
        pushedCount: body.outletIds.length,
        versionNumber: version.version_number
      };
    });
  });

  // GET /brands/:brandId/menu/versions/history - Get version history
  fastify.get('/:brandId/menu/versions/history', async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;
    const { brandId } = (request as any).params;

    // Try cache first (1-hour TTL)
    const cached = await getBrandVersionListCache(brandId);
    if (cached) return { data: cached };

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const brandCheck = await db.execute(sql`
        SELECT id FROM brands WHERE id = ${brandId} AND tenant_id = ${tenantId}
      `);
      if (brandCheck.rows.length === 0) {
        throw { statusCode: 404, message: 'Brand not found' };
      }

      const result = await db.execute(sql`
        SELECT 
          mv.id,
          mv.version_number,
          mv.label,
          mv.status,
          mv.published_at,
          mv.published_by,
          mv.is_active,
          u.name as published_by_name,
          COUNT(DISTINCT o.id) as outlet_count
        FROM menu_versions mv
        LEFT JOIN users u ON mv.published_by = u.id AND u.tenant_id = ${tenantId}
        LEFT JOIN outlets o ON o.current_menu_version_id = mv.id AND o.tenant_id = ${tenantId}
        WHERE mv.brand_id = ${brandId} AND mv.status = 'published' AND mv.tenant_id = ${tenantId}
        GROUP BY mv.id, mv.version_number, mv.label, mv.status, mv.published_at, mv.published_by, mv.is_active, u.name
        ORDER BY mv.version_number DESC
      `);

      // Populate cache for next request
      await setBrandVersionListCache(brandId, result.rows);

      return { data: result.rows };
    });
  });


  // POST /brands/:brandId/menu/versions/:versionId/rollback - Rollback to a previous version
  fastify.post('/:brandId/menu/versions/:versionId/rollback', async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = (request as any).authUser as AuthUser;
    const { brandId, versionId } = (request as any).params;

    // Check role authorization
    if (!roleKeys.includes('brand_hq') && !roleKeys.includes('owner')) {
      throw { statusCode: 403, message: 'Insufficient permissions. Requires brand_hq or owner role.' };
    }

    return withTenant(tenantId, userId, roleKeys[0]!, outletScope, async (db) => {
      const brandCheck = await db.execute(sql`
        SELECT id FROM brands WHERE id = ${brandId} AND tenant_id = ${tenantId}
      `);
      if (brandCheck.rows.length === 0) {
        throw { statusCode: 404, message: 'Brand not found' };
      }

      // Get the version to rollback to
      const versionResult = await db.execute(sql`
        SELECT id, version_number, label, snapshot_json, snapshot_hash
        FROM menu_versions
        WHERE id = ${versionId} AND brand_id = ${brandId} AND status = 'published' AND tenant_id = ${tenantId}
      `);

      if (versionResult.rows.length === 0) {
        throw { statusCode: 404, message: 'Menu version not found' };
      }

      const sourceVersion = versionResult.rows[0] as any;

      // Check for active orders using current version
      const activeOrdersResult = await db.execute(sql`
        SELECT COUNT(*) as count
        FROM orders o
        JOIN outlets out ON o.outlet_id = out.id AND out.tenant_id = ${tenantId}
        WHERE out.brand_id = ${brandId}
          AND o.status IN ('pending', 'confirmed', 'preparing')
          AND o.menu_version_id = (
            SELECT id FROM menu_versions 
            WHERE brand_id = ${brandId} AND is_active = true AND tenant_id = ${tenantId}
            LIMIT 1
          )
          AND o.tenant_id = ${tenantId}
      `);

      const activeOrderCount = (activeOrdersResult.rows[0] as any).count;
      if (activeOrderCount > 0) {
        return {
          warning: true,
          message: `There are ${activeOrderCount} active orders using the current menu version`,
          activeOrderCount,
          requiresConfirmation: true
        };
      }

      // Get next version number
      const maxVersionResult = await db.execute(sql`
        SELECT COALESCE(MAX(version_number), 0) as max_version
        FROM menu_versions
        WHERE brand_id = ${brandId} AND status = 'published' AND tenant_id = ${tenantId}
      `);
      const nextVersion = ((maxVersionResult.rows[0] as any).max_version || 0) + 1;

      // Mark all previous versions as inactive
      await db.execute(sql`
        UPDATE menu_versions
        SET is_active = false
        WHERE brand_id = ${brandId} AND status = 'published' AND tenant_id = ${tenantId}
      `);

      // Create new version with same content
      const newVersionId = randomUUID();
      await db.execute(sql`
        INSERT INTO menu_versions (
          id, tenant_id, brand_id, version_number, label, status,
          snapshot_json, snapshot_hash, published_at, published_by, is_active
        ) VALUES (
          ${newVersionId},
          ${tenantId},
          ${brandId},
          ${nextVersion},
          ${`Rollback to Version ${sourceVersion.version_number}`},
          'published',
          ${JSON.stringify(sourceVersion.snapshot_json)}::jsonb,
          ${sourceVersion.snapshot_hash},
          now(),
          ${userId},
          true
        )
      `);

      // Audit log
      await writeAuditLog(pool, {
        tenant_id: tenantId,
        actor_type: 'user',
        actor_id: userId,
        module: 'menu',
        action: 'menu:version:rollback',
        resource_type: 'menu_version',
        resource_id: newVersionId,
        metadata: { 
          brandId, 
          newVersionNumber: nextVersion,
          rolledBackFromVersion: sourceVersion.version_number,
          sourceVersionId: versionId
        },
      });

      // Invalidate Redis cache
      await redis.del(`menu:brand:${brandId}:active`);
      await redis.del(`menu:brand:${brandId}:versions`);

      reply.code(201);
      return {
        success: true,
        newVersionId,
        newVersionNumber: nextVersion,
        rolledBackFrom: sourceVersion.version_number
      };
    });
  });
}
