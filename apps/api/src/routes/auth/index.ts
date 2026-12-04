/**
 * apps/api/src/routes/auth/index.ts
 *
 * Authentication routes (login / refresh).
 *
 * B-005: Tokens are now issued via signAccessToken() from @pos/auth so that
 * every token carries the correct `aud` / `ctx` claim.
 *
 * The login endpoint issues 'dashboard' context tokens because it is used
 * by the tenant management UI.  POS terminals authenticate via a separate
 * device-auth flow (see routes/auth/devices.ts) and receive 'pos' tokens.
 */
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { getDb, sql, withTenant } from "@pos/db/client";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import {
  signAccessToken,
  verifyAccessToken,
  type JwtContext,
  authLoginAuditEntry,
  authLogoutAuditEntry,
  verifyPassword,
  hashPassword,
} from "@pos/auth";

import { randomUUID } from "crypto";
import { blockToken, isTokenBlocked, outletScopeStr } from "../../middleware/auth.ts";
import { auditWrite } from "../../middleware/audit-write.ts";

const loginSchema = z.object({
  body: z.object({
    email: z.string().email(),
    password: z.string().min(1),
  }),
});

/** Derive JWT outlet_scope from role assignments (null outlet = tenant-wide). */
export async function computeOutletScope(
  db: ReturnType<typeof getDb>,
  userId: string,
  tenantId: string,
  roleKeys: string[],
): Promise<"all" | string[]> {
  if (roleKeys.some((r) => ["owner", "admin", "brand_hq"].includes(r))) {
    return "all";
  }
  const res = await db.execute(sql`
    SELECT DISTINCT outlet_id::text AS outlet_id
    FROM user_role_assignments
    WHERE user_id = ${userId} AND tenant_id = ${tenantId} AND outlet_id IS NOT NULL
  `);
  const ids = (res.rows as { outlet_id: string }[])
    .map((r) => r.outlet_id)
    .filter(Boolean);
  if (ids.length === 0) return [];
  return ids;
}

export default async function authRoutes(fastify: FastifyInstance) {
  // ─── POST /auth/refresh ────────────────────────────────────────────────────
  // Refresh tokens are single-use. A successful refresh revokes the presented
  // refresh token before issuing a new access/refresh pair.
  fastify.post("/refresh", async (request: FastifyRequest, reply) => {
    const parsed = z.object({ refresh_token: z.string().min(1) }).safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "A refresh token is required." });
    }

    let payload: ReturnType<typeof verifyAccessToken>;
    try {
      payload = verifyAccessToken(parsed.data.refresh_token, "dashboard");
    } catch (err) {
      request.log.warn({ err }, "Dashboard refresh token rejected");
      return reply.code(401).send({ error: "Invalid or expired refresh token." });
    }

    try {
      const tenantId = payload["tenant_id"];
      const userId = payload["sub"];
      const roleKeys = payload["role_keys"];
      const outletScope = payload["outlet_scope"];
      const jti = payload["jti"];
      const exp = payload["exp"];

      if (
        payload["token_type"] !== "refresh" ||
        typeof tenantId !== "string" ||
        typeof userId !== "string" ||
        !Array.isArray(roleKeys) ||
        !roleKeys.every((role) => typeof role === "string") ||
        (outletScope !== "all" &&
          (!Array.isArray(outletScope) ||
            !outletScope.every((outletId) => typeof outletId === "string"))) ||
        typeof jti !== "string" ||
        typeof exp !== "number"
      ) {
        return reply.code(401).send({ error: "Invalid refresh token." });
      }

      if (await isTokenBlocked(jti)) {
        return reply.code(401).send({ error: "Refresh token has already been used." });
      }

      const remainingTtl = exp - Math.floor(Date.now() / 1000);
      if (remainingTtl <= 0) {
        return reply.code(401).send({ error: "Refresh token has expired." });
      }

      // Re-check the account and role assignments on every refresh. A
      // disabled user or removed role must not keep a month-long session alive.
      const db = getDb();
      const userResult = await db.execute(sql`
        SELECT
          u.id,
          u.tenant_id,
          u.is_active,
          u.is_blocked,
          COALESCE(
            array_agg(ur.role_key) FILTER (WHERE ur.role_key IS NOT NULL AND ur.role_key <> ''),
            ARRAY[]::text[]
          ) AS role_keys
        FROM users u
        LEFT JOIN user_role_assignments ur
          ON ur.user_id = u.id AND ur.tenant_id = u.tenant_id
        WHERE u.id = ${userId} AND u.tenant_id = ${tenantId}
        GROUP BY u.id
        LIMIT 1
      `);
      const currentUser = userResult.rows[0] as {
        id: string;
        tenant_id: string;
        is_active: boolean;
        is_blocked: boolean;
        role_keys: string[];
      } | undefined;

      if (!currentUser || currentUser.is_active === false || currentUser.is_blocked === true) {
        return reply.code(401).send({ error: "Account is unavailable." });
      }

      const currentRoleKeys = currentUser.role_keys ?? [];
      if (currentRoleKeys.length === 0) {
        return reply.code(401).send({ error: "No access role is assigned to this account." });
      }
      const currentOutletScope = await computeOutletScope(
        db,
        userId,
        tenantId,
        currentRoleKeys,
      );

      // Consume the refresh token with Redis SET NX. The earlier blocklist
      // read is only a fast rejection; this atomic write closes the race where
      // two tabs or API instances refresh the same token at the same time.
      const consumed = await blockToken(jti, remainingTtl);
      if (!consumed) {
        return reply.code(401).send({ error: "Refresh token has already been used." });
      }

      const claims = {
        sub: userId,
        tenant_id: tenantId,
        role_keys: currentRoleKeys,
        outlet_scope: currentOutletScope,
      };
      const accessToken = signAccessToken({
        ctx: "dashboard",
        payload: { ...claims, jti: randomUUID(), token_type: "access" },
        expiresIn: "24h",
      });
      const refreshToken = signAccessToken({
        ctx: "dashboard",
        payload: { ...claims, jti: randomUUID(), token_type: "refresh" },
        expiresIn: "30d",
      });

      return reply.send({
        success: true,
        access_token: accessToken,
        refresh_token: refreshToken,
      });
    } catch (err) {
      // Database or Redis failures are service failures, not bad credentials.
      // Returning 401 here would cause the browser to erase a valid session.
      request.log.error({ err }, "Dashboard refresh service failed");
      return reply.code(503).send({ error: "Authentication service temporarily unavailable." });
    }
  });

  // ─── GET /auth/me ──────────────────────────────────────────────────────────
  // Returns the current user's claims from the JWT token
  fastify.get("/me", async (request: FastifyRequest, reply) => {
    const authHeader = request.headers["authorization"];
    if (!authHeader?.startsWith("Bearer ")) {
      return reply.code(401).send({ error: "Unauthorized" });
    }

    const token = authHeader.slice(7);
    
    try {
      const decoded = verifyAccessToken(token, "dashboard") as Record<string, unknown>;
      
      return reply.send({
        success: true,
        claims: {
          sub: decoded.sub,
          tenant_id: decoded.tenant_id,
          role_keys: decoded.role_keys || [],
          outlet_scope: decoded.outlet_scope || "all",
          ctx: decoded.ctx,
          aud: decoded.aud,
        },
      });
    } catch (err) {
      return reply.code(401).send({ error: "Invalid or expired token" });
    }
  });

  // ─── POST /auth/logout ─────────────────────────────────────────────────────
  // B-006: Writes the JTI to the Redis blocklist so the token is immediately
  // revoked even before its natural expiry.
  fastify.post("/logout", async (request: FastifyRequest, reply) => {
    const authHeader = request.headers["authorization"];
    const accessToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
    const refreshToken = (request.body as { refresh_token?: unknown } | undefined)?.refresh_token;

    const revoke = async (rawToken: string) => {
      // Verify the signature before trusting a caller-supplied JTI. Expired
      // tokens no longer authenticate, so they do not need a blocklist entry.
      const decoded = jwt.decode(rawToken);
      if (!decoded || typeof decoded === "string") return;

      const context = decoded.ctx ?? decoded.aud;
      if (
        context !== "dashboard" &&
        context !== "pos" &&
        context !== "superadmin"
      ) return;

      let claims: ReturnType<typeof verifyAccessToken>;
      try {
        claims = verifyAccessToken(rawToken, context as JwtContext);
      } catch {
        // Invalid or expired credentials are already unusable.
        return;
      }

      if (claims.token_type !== "access" && claims.token_type !== "refresh") return;

      const jti = claims.jti;
      const exp = claims.exp;
      if (!jti || !exp) return;

      const remainingTtl = exp - Math.floor(Date.now() / 1000);
      // Keep Redis failures visible to the outer handler so logout never
      // reports a successful server-side revocation when the blocklist is down.
      if (remainingTtl > 0) await blockToken(jti, remainingTtl);
    };

    try {
      if (accessToken) await revoke(accessToken);
      if (typeof refreshToken === "string" && refreshToken) {
        await revoke(refreshToken);
      }
    } catch (err) {
      request.log.error({ err }, "Failed to revoke authentication token during logout");
      return reply.code(503).send({ error: "Authentication service temporarily unavailable." });
    }

    const user = request.authUser;
    if (user) {
      try {
        await withTenant(
          user.tenantId,
          user.id,
          user.roleKeys[0] ?? "cashier",
          outletScopeStr(user.outletScope),
          async (db) => {
            await auditWrite(
              db,
              authLogoutAuditEntry({
                tenantId: user.tenantId,
                userId: user.id,
                ip: request.ip,
                userAgent: request.headers["user-agent"] as string | undefined,
                requestId: typeof request.id === "string" ? request.id : undefined,
              }),
            );
          },
        );
      } catch (err) {
        request.log.error({ err }, "auth logout audit failed");
      }
    }

    reply.clearCookie("refresh_token", { path: "/api/v1/auth/refresh" });
    return reply.send({ success: true });
  });

  // ─── POST /auth/login ──────────────────────────────────────────────────────
  fastify.post(
    "/login",
    {
      schema: {
        body: {
          type: "object",
          required: ["email", "password"],
          properties: {
            email: { type: "string", format: "email" },
            password: { type: "string", minLength: 1 },
          },
        },
      },
    },
    async (request: FastifyRequest, reply) => {
      try {
        const input = request.body as any;
        const db = getDb();

        const res = await db.execute(sql`
          SELECT
            u.*,
            COALESCE(
              array_agg(ur.role_key) FILTER (WHERE ur.role_key IS NOT NULL AND ur.role_key <> ''),
              ARRAY[]::text[]
            ) AS role_keys
          FROM users u
          LEFT JOIN user_role_assignments ur
            ON u.id = ur.user_id AND ur.tenant_id = u.tenant_id
          WHERE u.email = ${input.email}
          GROUP BY u.id
        `);

        const user = res.rows[0] as any;
        if (!user) {
          return reply.code(401).send({ error: "Invalid credentials" });
        }

        // Check active/blocked using snake_case as returned by raw SQL
        if (user.is_active === false || user.is_blocked === true) {
          return reply.code(401).send({ error: "Invalid or disabled account" });
        }

        const isValid = await verifyPassword(
          input.password,
          user.password_hash,
        );


        if (!isValid) {
          return reply.code(401).send({ error: "Invalid credentials" });
        }

        // B-005: issue a 'dashboard' context token for web/manager login.
        // The token carries iss:'dine-os', aud:'dashboard', ctx:'dashboard'.
        const roleKeys = (user.role_keys as string[]) || [];
        if (roleKeys.length === 0) {
          return reply.code(403).send({ error: "No access role is assigned to this account." });
        }
        const outletScope = await computeOutletScope(
          db,
          user.id as string,
          user.tenant_id as string,
          roleKeys,
        );

        const tokenPayload = {
          sub: user.id as string,
          tenant_id: user.tenant_id as string,
          role_keys: roleKeys,
          outlet_scope: outletScope,
        };

        const accessToken = signAccessToken({
          ctx: "dashboard",
          payload: { ...tokenPayload, token_type: "access" },
          expiresIn: "24h",
        });

        const refreshToken = signAccessToken({
          ctx: "dashboard",
          payload: { ...tokenPayload, token_type: "refresh" },
          expiresIn: "30d",
        });

        const primaryRole = roleKeys[0] ?? "cashier";
        await withTenant(
          user.tenant_id as string,
          user.id as string,
          primaryRole,
          outletScope,
          async (db) => {
            await auditWrite(
              db,
              authLoginAuditEntry({
                tenantId: user.tenant_id as string,
                userId: user.id as string,
                ip: request.ip,
                userAgent: request.headers["user-agent"] as string | undefined,
                requestId:
                  typeof request.id === "string" ? request.id : undefined,
              }),
            );
          },
        );

        reply.setCookie("refresh_token", refreshToken, {
          httpOnly: true,
          secure: process.env["NODE_ENV"] === "production",
          sameSite: "lax",
          path: "/api/v1/auth/refresh",
          maxAge: 30 * 24 * 60 * 60, // 30 days
        });

        return reply.send({
          success: true,
          access_token: accessToken,
          refresh_token: refreshToken,
          claims: {
            iss: "dine-os",
            aud: "dashboard",
            ctx: "dashboard",
            sub: user.id,
            tenant_id: user.tenant_id,
            role_keys: user.role_keys || [],
            outlet_scope: outletScope,
          },
          user: {
            id: user.id,
            email: user.email,
            tenant_id: user.tenant_id,
            full_name: user.full_name,
            role_keys: roleKeys,
            outlet_scope: outletScope,
          },
        });
      } catch (err: any) {
        request.log.error({ err }, "Login API Error");
        return reply.code(500).send({ error: "Internal server error" });
      }
    },
  );

  // ─── POST /auth/change-password ──────────────────────────────────────────
  fastify.post(
    "/change-password",
    {
      schema: {
        body: {
          type: "object",
          required: ["current_password", "new_password"],
          properties: {
            current_password: { type: "string" },
            new_password: { type: "string", minLength: 6 },
          },
        },
      },
    },
    async (request: FastifyRequest, reply) => {
      try {
        const { tenantId, id: userId, roleKeys, outletScope } = request.authUser;
        const input = request.body as any;
        const db = getDb();

        const res = await db.execute(sql`
          SELECT password_hash FROM users WHERE id = ${userId} AND tenant_id = ${tenantId} LIMIT 1
        `);
        const user = res.rows[0] as any;
        if (!user) return reply.code(404).send({ error: "User not found" });

        const isValid = await verifyPassword(input.current_password, user.password_hash);
        if (!isValid) return reply.code(401).send({ error: "Incorrect current password" });

        const newHash = await hashPassword(input.new_password);
        await db.execute(sql`
          UPDATE users SET password_hash = ${newHash}, updated_at = now()
          WHERE id = ${userId} AND tenant_id = ${tenantId}
        `);

        await withTenant(tenantId, userId, roleKeys[0] ?? "manager", outletScope, async (tDb) => {
          await auditWrite(tDb, {
            tenant_id: tenantId,
            actor_type: "user",
            actor_id: userId,
            module: "users",
            action: "user:change_password",
            resource_type: "user",
            resource_id: userId,
          });
        });

        return reply.send({ success: true });
      } catch (err: any) {
        console.error("Change password error:", err);
        return reply.code(500).send({ error: "Internal server error" });
      }
    }
  );
}
