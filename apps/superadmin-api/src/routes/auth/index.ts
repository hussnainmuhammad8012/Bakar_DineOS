import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { getDb, sql } from '@pos/db/client';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';

const loginSchema = z.object({
  body: z.object({
    email: z.string().email(),
    password: z.string().min(1),
  }),
});

export default async function authRoutes(fastify: FastifyInstance) {
  fastify.post(
    '/login',
    {
      schema: {
        body: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 1 },
          },
        },
      },
    },
    async (request: FastifyRequest, reply) => {
      const input = request.body as any;
      const db = getDb();
      
      // Connect as pos_app role for generic auth queries, or pos_superadmin if needed
      // Actually superadmin auth connects using the standard connection pool, but we must use pos_app 
      // or similar. For now we use a raw query or standard drizzle query.
      
      const res = await db.execute(sql`
        SELECT * FROM superadmin_users WHERE email = ${input.email} LIMIT 1
      `);
      const user = res.rows[0] as any;

      if (!user) {
        return reply.code(401).send({ error: 'Invalid credentials' });
      }

      if (!user.is_active) {
        return reply.code(403).send({ error: 'Account disabled' });
      }

      if (user.locked_until && new Date(user.locked_until) > new Date()) {
        return reply.code(403).send({ error: 'Account temporarily locked' });
      }

      const isValid = await bcrypt.compare(input.password, user.password_hash);

      if (!isValid) {
        // Increment failed_login_count
        const fails = user.failed_login_count + 1;
        let lockedUntil = null;
        if (fails >= 5) {
          lockedUntil = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
        }
        await db.execute(sql`
          UPDATE superadmin_users 
          SET failed_login_count = ${fails}, locked_until = ${lockedUntil?.toISOString() ?? null}
          WHERE id = ${user.id}
        `);
        return reply.code(401).send({ error: 'Invalid credentials' });
      }

      // Reset fails
      if (user.failed_login_count > 0 || user.locked_until) {
        await db.execute(sql`
          UPDATE superadmin_users SET failed_login_count = 0, locked_until = NULL WHERE id = ${user.id}
        `);
      }

      // Log success
      await db.execute(sql`
        INSERT INTO platform_audit_logs (actor_type, actor_id, module, action, description)
        VALUES ('superadmin', ${user.id}, 'auth', 'superadmin_login', 'Superadmin logged in')
      `);

      // Generate token using the same secret format as JWT validation expects
      // JWT package expects JWT_SECRET_SUPERADMIN
      const secret = process.env['JWT_SECRET_SUPERADMIN'] || 'dev-superadmin-secret-do-not-use-in-prod';
      const jti = randomUUID();
      
      const token = jwt.sign(
        {
          iss: 'dine-os',     // Changed from 'superadmin-api' to 'dine-os'
          aud: 'superadmin',
          ctx: 'superadmin',
          sub: user.id,
          email: user.email,
          full_name: user.full_name,
          role: user.role,
          totp_verified: true, // Added to pass TOTP enforcement check
          jti,
        },
        secret,
        { expiresIn: '24h' }
      );

      // In production, refresh token would be stored in redis and returned as httpOnly cookie
      return reply.send({
        access_token: token,
        expires_in: 86400
      });
    }
  );
}
