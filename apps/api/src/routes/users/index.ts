/**
 * Users & RBAC API (Part 6.13)
 *
 * Security posture (audit B-007, B-009, B-015):
 * - Every UPDATE / DELETE matches on `id AND tenant_id` for defense in depth.
 *   RLS (migration 021) is the floor; this is the belt and braces.
 * - Audit log columns match schema exactly (actor_id, not user_id).
 * - Manager-PIN override verifies a DIFFERENT user's PIN (B-009).
 */
import type { FastifyInstance, FastifyRequest } from "fastify";
import { withTenant, sql } from "@pos/db/client";
import {
  CreateUserSchema,
  UpdateUserSchema,
  ResetPinSchema,
  BlockUserSchema,
  LoginRestrictionsSchema,
  PermissionOverrideSchema,
  UpdateRoleSchema,
  PinOverrideSchema,
  UserQuerySchema,
} from "@pos/validators/api/users";
import {
  signOverrideToken,
  signElevationToken,
  verifyPin,
  hashPin,
  hashPassword,
  writeAuditLog,
  isElevationTokenV2Enabled,
} from "@pos/auth";
import type { DrizzleDb } from "@pos/auth";
import { randomUUID } from "crypto";
import bcrypt from "bcrypt";


/** Throw a 404 with no information about whether the resource exists in another tenant. */
function notFoundOrForbidden(): never {
  const err = new Error("Not found") as Error & {
    statusCode: number;
    code: string;
  };
  err.statusCode = 404;
  err.code = "NOT_FOUND";
  throw err;
}

/**
 * Insert an audit_logs row using @pos/auth's writeAuditLog so that the
 * correct column name (actor_id, not user_id) is always used and the logic
 * is DRY (B-015).  The Drizzle db instance obtained from withTenant() is
 * passed directly so the INSERT participates in the same transaction.
 */
async function audit(
  db: DrizzleDb,
  args: {
    tenantId: string;
    actorId: string | null;
    module: string;
    action: string;
    resourceType: string;
    resourceId: string;
    before?: unknown;
    after?: unknown;
    outletId?: string | null;
    pinOverrideId?: string | null;
  },
): Promise<void> {
  await writeAuditLog(db, {
    tenant_id: args.tenantId,
    actor_type: "user",
    actor_id: args.actorId ?? undefined,
    outlet_id: args.outletId ?? undefined,
    module: args.module,
    action: args.action,
    resource_type: args.resourceType,
    resource_id: args.resourceId,
    before_state: args.before as Record<string, unknown> | undefined,
    after_state: args.after as Record<string, unknown> | undefined,
    pin_override_id: args.pinOverrideId ?? undefined,
  });
}

export default async function usersRoutes(fastify: FastifyInstance) {
  // ─── GET /api/v1/users ───────────────────────────────────────────────────────────
  fastify.get("/", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const q = UserQuerySchema.parse((request as any).query);
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const rows = await db.execute(sql`
        SELECT u.id, u.full_name, u.email, u.phone, u.is_active, u.is_blocked, u.created_at,
               COALESCE(array_agg(ur.role_key) FILTER (WHERE ur.role_key IS NOT NULL), '{}') as role_keys
        FROM users u
        LEFT JOIN user_role_assignments ur ON u.id = ur.user_id 
          AND ur.tenant_id = u.tenant_id 
          AND ur.revoked_at IS NULL
          ${q.outlet_id ? sql`AND (ur.outlet_id = ${q.outlet_id}::uuid OR ur.outlet_id IS NULL)` : sql``}
        WHERE u.tenant_id = ${tenantId}
          AND u.deleted_at IS NULL
          ${q.is_active !== undefined ? sql`AND u.is_active = ${q.is_active}` : sql``}
          ${q.search ? sql`AND (u.full_name ILIKE ${`%${q.search}%`} OR u.email ILIKE ${`%${q.search}%`} OR u.phone ILIKE ${`%${q.search}%`})` : sql``}
          ${q.outlet_id ? sql`AND EXISTS (
            SELECT 1 FROM user_role_assignments ur2
            WHERE ur2.user_id = u.id
              AND ur2.tenant_id = ${tenantId}
              AND ur2.revoked_at IS NULL
              AND (ur2.outlet_id = ${q.outlet_id}::uuid OR ur2.outlet_id IS NULL)
          )` : sql``}
          ${(q.role || q.role_key) ? sql`AND EXISTS (
            SELECT 1 FROM user_role_assignments ur3
            WHERE ur3.user_id = u.id
              AND ur3.tenant_id = ${tenantId}
              AND ur3.revoked_at IS NULL
              AND ur3.role_key = ${q.role || q.role_key}
              ${q.outlet_id ? sql`AND (ur3.outlet_id = ${q.outlet_id}::uuid OR ur3.outlet_id IS NULL)` : sql``}
          )` : sql``}
        GROUP BY u.id
        ORDER BY u.full_name
        LIMIT ${q.limit}
      `);
        return { data: rows.rows };
      },
    );
  });

  // ─── POST /api/v1/users ──────────────────────────────────────────────────────────
  fastify.post("/", async (request: FastifyRequest, reply) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const body = CreateUserSchema.parse(request.body);
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const newId = randomUUID();
        const pinHash = body.pin ? await hashPin(body.pin) : null;
        // Hash the dashboard/mobile login password (separate from POS PIN).
        const passwordHash = body.password
          ? await hashPassword(body.password)
          : null;


        await db.execute(sql`
          INSERT INTO users (
            id, tenant_id, full_name, display_name,
            email, phone, password_hash, pin_hash,
            preferred_locale, is_active
          )
          VALUES (
            ${newId}, ${tenantId}, ${body.full_name}, ${body.display_name ?? null},
            ${body.email ?? null}, ${body.phone ?? null}, ${passwordHash}, ${pinHash},
            ${body.preferred_locale}, true
          )
        `);

        // Insert role assignments.
        // When outlet_scope is a specific list of outlet UUIDs we create one
        // assignment per role × outlet so per-outlet RLS can be applied later.
        // When outlet_scope is "all" we omit outlet_id (NULL = no restriction).
        const outletIds = Array.isArray(body.outlet_scope)
          ? body.outlet_scope
          : [];

        if (outletIds.length > 0) {
          for (const roleKey of body.role_keys) {
            for (const outletId of outletIds) {
              await db.execute(sql`
                INSERT INTO user_role_assignments (id, user_id, role_key, tenant_id, outlet_id)
                VALUES (${randomUUID()}, ${newId}, ${roleKey}, ${tenantId}, ${outletId})
              `);
            }
          }
        } else {
          // outlet_scope = "all" — single assignment without outlet constraint
          for (const roleKey of body.role_keys) {
            await db.execute(sql`
              INSERT INTO user_role_assignments (id, user_id, role_key, tenant_id)
              VALUES (${randomUUID()}, ${newId}, ${roleKey}, ${tenantId})
            `);
          }
        }

        await audit(db, {
          tenantId,
          actorId: userId,
          module: "users",
          action: "user:create",
          resourceType: "user",
          resourceId: newId,
          after: {
            full_name: body.full_name,
            display_name: body.display_name,
            role_keys: body.role_keys,
            outlet_scope: body.outlet_scope,
          },
        });
        reply.code(201);
        return { id: newId };
      },
    );
  });

  // ─── PATCH /api/v1/users/:id (B-007: tenant filter) ─────────────────────────────
  fastify.patch("/:id", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    const body = UpdateUserSchema.parse(request.body);
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const result = await db.execute(sql`
        UPDATE users SET
          full_name = COALESCE(${body.full_name ?? null}, full_name),
          email = COALESCE(${body.email ?? null}, email),
          phone = COALESCE(${body.phone ?? null}, phone),
          updated_at = now()
        WHERE id = ${id} AND tenant_id = ${tenantId}
      `);
        if ((result as any).rowCount !== 1) notFoundOrForbidden();
        await audit(db, {
          tenantId,
          actorId: userId,
          module: "users",
          action: "user:update",
          resourceType: "user",
          resourceId: id,
          after: body,
        });
        return { success: true };
      },
    );
  });

  // ─── DELETE /api/v1/users/:id (soft delete; B-007 tenant filter) ──────────────────────
  fastify.delete("/:id", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const result = await db.execute(sql`
        UPDATE users SET deleted_at = now(), is_active = false, updated_at = now()
        WHERE id = ${id} AND tenant_id = ${tenantId}
      `);
        if ((result as any).rowCount !== 1) notFoundOrForbidden();
        await audit(db, {
          tenantId,
          actorId: userId,
          module: "users",
          action: "user:delete",
          resourceType: "user",
          resourceId: id,
        });
        return { success: true };
      },
    );
  });

  // ─── POST /api/v1/users/:id/reset-pin (B-007 + correct audit columns) ──────────────
  fastify.post("/:id/reset-pin", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    const body = ResetPinSchema.parse(request.body);
    const pinHash = await hashPin(body.new_pin);

    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const result = await db.execute(sql`
        UPDATE users
           SET pin_hash = ${pinHash}, pin_failed_count = 0, pin_locked_until = NULL, updated_at = now()
         WHERE id = ${id} AND tenant_id = ${tenantId}
      `);
        if ((result as any).rowCount !== 1) notFoundOrForbidden();
        await audit(db, {
          tenantId,
          actorId: userId,
          module: "users",
          action: "user:reset_pin",
          resourceType: "user",
          resourceId: id,
        });
        return { success: true };
      },
    );
  });

  // ─── POST /api/v1/users/:id/block (B-007; B-017 WS emit pending) ──────────────────
  fastify.post("/:id/block", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    const body = BlockUserSchema.parse(request.body);
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const result = await db.execute(sql`
        UPDATE users
           SET is_blocked = true, blocked_at = now(), blocked_by = ${userId},
               block_reason = ${body.reason}, updated_at = now()
         WHERE id = ${id} AND tenant_id = ${tenantId}
      `);
        if ((result as any).rowCount !== 1) notFoundOrForbidden();
        await db.execute(sql`
        INSERT INTO blocked_users_log (id, tenant_id, user_id, blocked_by, reason, blocked_at)
        VALUES (${randomUUID()}, ${tenantId}, ${id}, ${userId}, ${body.reason}, now())
      `);
        await audit(db, {
          tenantId,
          actorId: userId,
          module: "users",
          action: "user:block",
          resourceType: "user",
          resourceId: id,
          after: { reason: body.reason },
        });

        // B-017: Emit user:blocked WebSocket event so POS terminals
        // subscribed to this tenant's channel force an immediate logout
        // of the blocked user (within ~2 s, per spec).
        //
        // We access the Socket.IO server via fastify.io which is attached by
        // websocketPlugin. Emit to the tenant-wide namespace room so every
        // outlet session for this tenant receives the event.
        const io = (fastify as any).io;
        if (io) {
          io.to(`ns:tenant:${tenantId}`).emit("user:blocked", {
            user_id: id,
            tenant_id: tenantId,
            blocked_by: userId,
            reason: body.reason,
          });
        }

        return { success: true };
      },
    );
  });

  // ─── POST /api/v1/users/:id/unblock (B-007) ────────────────────────────────────
  fastify.post("/:id/unblock", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const result = await db.execute(sql`
        UPDATE users
           SET is_blocked = false, blocked_at = NULL, blocked_by = NULL,
               block_reason = NULL, updated_at = now()
         WHERE id = ${id} AND tenant_id = ${tenantId}
      `);
        if ((result as any).rowCount !== 1) notFoundOrForbidden();
        await audit(db, {
          tenantId,
          actorId: userId,
          module: "users",
          action: "user:unblock",
          resourceType: "user",
          resourceId: id,
        });
        return { success: true };
      },
    );
  });

  // ─── GET /api/v1/users/:id/login-restrictions (B-007) ──────────────────────────────
  fastify.get("/:id/login-restrictions", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const rows = await db.execute(sql`
        SELECT * FROM user_login_restrictions
         WHERE user_id = ${id} AND tenant_id = ${tenantId}
         ORDER BY day_of_week
      `);
        return { data: rows.rows };
      },
    );
  });

  // ─── PUT /api/v1/users/:id/login-restrictions (B-007) ─────────────────────────────
  fastify.put("/:id/login-restrictions", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    const body = LoginRestrictionsSchema.parse(request.body);
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        // Verify the user belongs to this tenant before mutating restrictions.
        const owner = await db.execute(sql`
        SELECT id FROM users WHERE id = ${id} AND tenant_id = ${tenantId} LIMIT 1
      `);
        if (owner.rows.length === 0) notFoundOrForbidden();

        await db.execute(sql`
        DELETE FROM user_login_restrictions
         WHERE user_id = ${id} AND tenant_id = ${tenantId}
      `);
        for (const r of body.restrictions) {
          await db.execute(sql`
          INSERT INTO user_login_restrictions (id, tenant_id, user_id, day_of_week, allowed_from_pkt, allowed_to_pkt, crosses_midnight)
          VALUES (${randomUUID()}, ${tenantId}, ${id}, ${r.day_of_week}, ${r.allowed_from_pkt}, ${r.allowed_to_pkt}, ${r.crosses_midnight})
        `);
        }
        await audit(db, {
          tenantId,
          actorId: userId,
          module: "users",
          action: "user:update_login_restrictions",
          resourceType: "user",
          resourceId: id,
          after: { restrictions: body.restrictions },
        });
        return { success: true };
      },
    );
  });

  // ─── GET /api/v1/users/:id/permission-overrides (B-007) ────────────────────────────
  fastify.get("/:id/permission-overrides", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    const { id } = (request as any).params;
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const rows = await db.execute(sql`
        SELECT * FROM user_permission_overrides
         WHERE user_id = ${id} AND tenant_id = ${tenantId}
      `);
        return { data: rows.rows };
      },
    );
  });

  // ─── POST /api/v1/users/:id/permission-overrides (B-007) ─────────────────────────
  fastify.post(
    "/:id/permission-overrides",
    async (request: FastifyRequest, reply) => {
      const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
      const { id } = (request as any).params;
      const body = PermissionOverrideSchema.parse(request.body);
      return withTenant(
        tenantId,
        userId,
        roleKeys[0]!,
        outletScope,
        async (db) => {
          // Confirm the target user belongs to this tenant.
          const owner = await db.execute(sql`
        SELECT id FROM users WHERE id = ${id} AND tenant_id = ${tenantId} LIMIT 1
      `);
          if (owner.rows.length === 0) notFoundOrForbidden();

          const ovId = randomUUID();
          await db.execute(sql`
        INSERT INTO user_permission_overrides (id, tenant_id, user_id, permission_key, effect, granted_by, reason)
        VALUES (${ovId}, ${tenantId}, ${id}, ${body.permission_key}, ${body.effect}, ${userId}, ${body.reason ?? null})
        ON CONFLICT (user_id, permission_key)
          DO UPDATE SET effect = EXCLUDED.effect, reason = EXCLUDED.reason
      `);
          await audit(db, {
            tenantId,
            actorId: userId,
            module: "users",
            action: "user:permission_override",
            resourceType: "user",
            resourceId: id,
            after: { permission_key: body.permission_key, effect: body.effect },
          });
          reply.code(201);
          return { id: ovId };
        },
      );
    },
  );

  // ─── GET /api/v1/roles ─────────────────────────────────────────────────────────────
  fastify.get("/roles", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const rows = await db.execute(sql`
        SELECT * FROM role_permission_sets WHERE tenant_id = ${tenantId} ORDER BY role_key
      `);
        return { data: rows.rows };
      },
    );
  });

  // ─── PATCH /api/v1/roles/:role_key/permissions (B-007) ────────────────────────────
  fastify.patch(
    "/roles/:role_key/permissions",
    async (request: FastifyRequest) => {
      const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
      const { role_key } = (request as any).params;
      const body = UpdateRoleSchema.parse(request.body);
      return withTenant(
        tenantId,
        userId,
        roleKeys[0]!,
        outletScope,
        async (db) => {
          const result = await db.execute(sql`
        UPDATE role_permission_sets SET
          permission_keys = COALESCE(${body.permission_keys ? JSON.stringify(body.permission_keys) : null}::jsonb, permission_keys),
          is_enabled = COALESCE(${body.is_enabled ?? null}, is_enabled),
          updated_at = now()
        WHERE tenant_id = ${tenantId} AND role_key = ${role_key}
      `);
          if ((result as any).rowCount !== 1) notFoundOrForbidden();
          await audit(db, {
            tenantId,
            actorId: userId,
            module: "roles",
            action: "role:update",
            resourceType: "role",
            resourceId: role_key,
            after: body,
          });
          return { success: true };
        },
      );
    },
  );

  // ─── GET /api/v1/shifts/active ─────────────────────────────────────────────────────────
  fastify.get("/shifts/active", async (request: FastifyRequest) => {
    const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
    return withTenant(
      tenantId,
      userId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        const rows = await db.execute(sql`
        SELECT uss.*, u.full_name, u.display_name FROM user_shift_sessions uss
        JOIN users u ON uss.user_id = u.id AND u.tenant_id = uss.tenant_id
        WHERE uss.tenant_id = ${tenantId} AND uss.ended_at IS NULL
        ORDER BY uss.started_at DESC
      `);
        return { data: rows.rows };
      },
    );
  });

  // ─── POST /api/v1/users/pin-override (B-009: REAL manager-PIN override) ──────────────
  //
  // FIXED (B-009):
  //   OLD bug: looked up the REQUESTER'S pin_hash and validated against
  //   body.manager_pin. A cashier typing their own PIN would pass the check,
  //   receive a valid override token, and could void orders without any
  //   manager involvement. Audit records the cashier as both requester and
  //   approver — all fraud controls bypassed.
  //
  //   NEW behaviour:
  //   1. Body parsed with PinOverrideSchema (requires manager_user_id UUID).
  //   2. Self-override rejected: requesterId !== manager_user_id enforced.
  //   3. manager_user_id must exist and be active/unblocked in same tenant.
  //   4. Manager's role must grant permission_key.
  //   5. Manager's PIN verified with verifyPin() (bcrypt + pepper, timing-safe).
  //   6. Approval recorded in pin_override_logs with BOTH requester and
  //      approver IDs; used_at is NULL (single-use: first consumer sets it).
  //   7. A signed JWT override token (5 min TTL, purpose:'pin_override') is
  //      returned; the jti is stored so the consuming endpoint can mark it
  //      used and reject second use with 410.
  fastify.post("/pin-override", async (request: FastifyRequest, reply) => {
    const {
      tenantId,
      id: requesterId,
      roleKeys,
      outletScope,
    } = request.authUser;

    // Step 1: Parse and validate request body.
    const body = PinOverrideSchema.parse(request.body);

    return withTenant(
      tenantId,
      requesterId,
      roleKeys[0]!,
      outletScope,
      async (db) => {
        // Step 2: Self-override guard (cashier cannot approve their own action).
        if (body.manager_user_id === requesterId) {
          return reply.code(403).send({
            error: {
              code: "PIN_OVERRIDE_SELF_FORBIDDEN",
              message: "A user cannot approve their own override.",
            },
          });
        }

        // Step 3: Manager must exist, be active, and have a PIN set — all in
        // this tenant (cross-tenant spoof protection).
        const managerRow = await db.execute(sql`
        SELECT u.id, u.pin_hash, u.is_blocked, u.is_active
          FROM users u
         WHERE u.id     = ${body.manager_user_id}
           AND u.tenant_id = ${tenantId}
         LIMIT 1
      `);
        const manager = managerRow.rows[0] as
          | {
              id: string;
              pin_hash: string | null;
              is_blocked: boolean;
              is_active: boolean;
            }
          | undefined;

        if (
          !manager ||
          !manager.is_active ||
          manager.is_blocked ||
          !manager.pin_hash
        ) {
          // Deliberately vague — don't leak whether the user exists or is
          // blocked so an attacker can't enumerate manager accounts.
          return reply.code(403).send({
            error: {
              code: "PIN_OVERRIDE_DENIED",
              message: "Manager is not eligible to approve.",
            },
          });
        }

        // Step 4: Manager's role must grant the requested permission.
        // Checks role_permission_sets.permission_keys (jsonb @> operator on
        // the key string) joined to the manager's role assignments.
        const granted = await db.execute(sql`
        SELECT 1
          FROM user_role_assignments ura
          JOIN role_permission_sets rps
            ON rps.role_key   = ura.role_key
           AND rps.tenant_id  = ura.tenant_id
         WHERE ura.user_id    = ${body.manager_user_id}
           AND ura.tenant_id  = ${tenantId}
           AND rps.is_enabled = true
           AND rps.permission_keys ? ${body.permission_key}
         LIMIT 1
      `);
        if (granted.rows.length === 0) {
          return reply.code(403).send({
            error: {
              code: "PIN_OVERRIDE_DENIED",
              message: "Manager does not hold the required permission.",
            },
          });
        }

        // Step 5: Verify the MANAGER'S PIN — this is the critical fix.
        // verifyPin() uses bcrypt + the BCRYPT_PEPPER env var for timing-safe
        // comparison. A cashier entering their own PIN gets 403 here because
        // manager.pin_hash belongs to the manager, not the requester.

        // B-035: Check if manager is PIN-locked before attempting verification.
        const lockRow = await db.execute(sql`
        SELECT pin_failed_count, pin_locked_until
          FROM users
         WHERE id = ${body.manager_user_id}
           AND tenant_id = ${tenantId}
         LIMIT 1
        `);
        const lockState = lockRow.rows[0] as
          | { pin_failed_count: number | null; pin_locked_until: string | null }
          | undefined;
        if (lockState?.pin_locked_until && new Date(lockState.pin_locked_until) > new Date()) {
          return reply.code(423).send({
            error: {
              code: "PIN_LOCKED",
              message: `Manager PIN is locked until ${lockState.pin_locked_until}. Try again later.`,
            },
          });
        }

        const valid = await verifyPin(body.manager_pin, manager.pin_hash);
        if (!valid) {
          // B-035: Increment failed PIN count. After 5 failures, lock for 15 min.
          const MAX_PIN_ATTEMPTS = 5;
          const LOCKOUT_MINUTES = 15;
          const currentFailed = (lockState?.pin_failed_count ?? 0) + 1;

          if (currentFailed >= MAX_PIN_ATTEMPTS) {
            const lockUntil = new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000).toISOString();
            await db.execute(sql`
            UPDATE users
               SET pin_failed_count = ${currentFailed},
                   pin_locked_until = ${lockUntil}::timestamptz,
                   updated_at = now()
             WHERE id = ${body.manager_user_id}
               AND tenant_id = ${tenantId}
            `);

            // Emit PIN lockout event so POS terminals are notified
            const io = (fastify as any).io;
            if (io) {
              io.to(`ns:tenant:${tenantId}`).emit("user:pin_locked", {
                user_id: body.manager_user_id,
                tenant_id: tenantId,
                locked_until: lockUntil,
                reason: `${MAX_PIN_ATTEMPTS} failed PIN attempts`,
              });
            }

            // Notify the owner
            await db.execute(sql`
            INSERT INTO notifications (id, tenant_id, type, title, body, recipient_user_id, created_at)
            VALUES (
              ${randomUUID()}, ${tenantId}, 'security_alert',
              'PIN Lockout Alert',
              ${'Manager ' + body.manager_user_id + ' locked out after ' + MAX_PIN_ATTEMPTS + ' failed PIN attempts.'},
              NULL, now()
            )
            `);

            return reply.code(423).send({
              error: {
                code: "PIN_LOCKED",
                message: `Too many failed attempts. PIN locked for ${LOCKOUT_MINUTES} minutes.`,
              },
            });
          } else {
            await db.execute(sql`
            UPDATE users
               SET pin_failed_count = ${currentFailed}, updated_at = now()
             WHERE id = ${body.manager_user_id}
               AND tenant_id = ${tenantId}
            `);
          }

          return reply.code(403).send({
            error: {
              code: "PIN_OVERRIDE_DENIED",
              message: "Invalid manager PIN.",
            },
          });
        }

        // B-035: Reset failed PIN counter on successful verification
        if (lockState && (lockState.pin_failed_count ?? 0) > 0) {
          await db.execute(sql`
          UPDATE users
             SET pin_failed_count = 0, pin_locked_until = NULL, updated_at = now()
           WHERE id = ${body.manager_user_id}
             AND tenant_id = ${tenantId}
          `);
        }


        // Step 6: Record the approval log BEFORE issuing the token so there is
        // no window where a token exists but no audit trail does.
        const jti = randomUUID();
        const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
        const elevationOn = isElevationTokenV2Enabled();
        const elevationJti = elevationOn ? randomUUID() : null;
        const terminalId =
          (request.headers["x-device-id"] as string | undefined) ??
          request.authUser.deviceId ??
          "unknown";

        await db.execute(sql`
        INSERT INTO pin_override_logs (
          id,          tenant_id,   outlet_id,
          requested_by_user_id,     approved_by_user_id,
          permission_key,           resource_type,
          resource_id,              reason,
          override_token_jti,       elevation_token_jti,
          expires_at,
          granted_at,               used_at
        ) VALUES (
          ${randomUUID()},
          ${tenantId},
          ${body.target_resource?.id ?? null},
          ${requesterId},
          ${body.manager_user_id},
          ${body.permission_key},
          ${body.target_resource?.type ?? null},
          ${body.target_resource?.id ?? null},
          ${body.reason},
          ${jti},
          ${elevationJti},
          ${expiresAt},
          now(),
          NULL
        )
      `);

        // Step 7: Audit both the requester and the approver in the same record.
        await audit(db, {
          tenantId,
          actorId: requesterId,
          module: "pin_override",
          action: "pin_override",
          resourceType: body.target_resource?.type ?? "permission",
          resourceId: body.target_resource?.id ?? body.permission_key,
          after: {
            permission_key: body.permission_key,
            requester_id: requesterId,
            approver_user_id: body.manager_user_id,
            jti,
            expires_at: expiresAt,
          },
        });

        // Step 8: Sign a short-lived JWT override token so the consuming
        // endpoint can verify it cryptographically instead of doing a DB
        // round-trip on every check.
        const overrideToken = signOverrideToken({
          requesterId,
          approverId: body.manager_user_id,
          permissionKey: body.permission_key,
          jti,
          expiresAt,
        });

        const elevationToken =
          elevationOn && elevationJti
            ? signElevationToken({
                requesterId,
                approverId: body.manager_user_id,
                permissionKey: body.permission_key,
                terminalId,
                jti: elevationJti,
              })
            : undefined;

        return {
          override_token: overrideToken,
          elevation_token: elevationToken,
          jti,
          elevation_jti: elevationJti ?? undefined,
          expires_at: expiresAt,
        };
      },
    );
  });

  // ─── POST /api/v1/users/pin-override/:jti/consume (B-009: single-use enforcement) ──
  //
  // Marks a pin_override_logs row as used. After this, the token is dead;
  // any second call returns 410 Gone.
  //
  // Consuming endpoints (e.g. order void) should call this atomically in the
  // same DB transaction as the privileged action so a rollback also un-marks
  // the token.
  fastify.post(
    "/pin-override/:jti/consume",
    async (request: FastifyRequest, reply) => {
      const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
      const { jti } = (request as any).params as { jti: string };

      return withTenant(
        tenantId,
        userId,
        roleKeys[0]!,
        outletScope,
        async (db) => {
          // Find the log entry, scoped to this tenant.
          const rows = await db.execute(sql`
        SELECT id, used_at, expires_at
          FROM pin_override_logs
         WHERE tenant_id = ${tenantId}
           AND (
             override_token_jti = ${jti}
             OR elevation_token_jti = ${jti}
           )
         LIMIT 1
      `);

          const row = rows.rows[0] as
            | { id: string; used_at: string | null; expires_at: string }
            | undefined;

          if (!row) {
            return reply.code(404).send({
              error: {
                code: "OVERRIDE_TOKEN_NOT_FOUND",
                message: "Override token not found.",
              },
            });
          }

          // Already consumed — return 410 Gone (idempotency is intentionally
          // NOT offered for single-use tokens).
          if (row.used_at !== null) {
            return reply.code(410).send({
              error: {
                code: "OVERRIDE_TOKEN_USED",
                message: "Override token has already been used.",
              },
            });
          }

          // Expired (belt-and-braces; the JWT signature already enforces this).
          if (new Date(row.expires_at) < new Date()) {
            return reply.code(410).send({
              error: {
                code: "OVERRIDE_TOKEN_EXPIRED",
                message: "Override token has expired.",
              },
            });
          }

          // Mark as used.
          await db.execute(sql`
        UPDATE pin_override_logs
           SET used_at = now()
         WHERE id = ${row.id}
           AND tenant_id = ${tenantId}
           AND used_at IS NULL
      `);

          return { consumed: true, jti };
        },
      );
    },
  );
}
