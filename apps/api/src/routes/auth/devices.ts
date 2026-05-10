import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { getDb, sql } from '@pos/db/client';
import { randomUUID, generateKeyPairSync } from 'crypto';

const activateSchema = z.object({
  body: z.object({
    licenseKey: z.string(),
    fingerprint: z.string(),
    deviceLabel: z.string(),
    osInfo: z.string().optional(),
  }),
});

export default async function deviceRoutes(fastify: FastifyInstance) {
  fastify.post(
    '/activate',
    {
      schema: {
        body: {
          type: 'object',
          required: ['licenseKey', 'fingerprint', 'deviceLabel'],
          properties: {
            licenseKey: { type: 'string' },
            fingerprint: { type: 'string' },
            deviceLabel: { type: 'string' },
            osInfo: { type: 'string' },
          },
        },
      },
    },
    async (request: FastifyRequest, reply) => {
      const input = request.body as any;
      const db = getDb();
      
      // 1. Find license key
      const lkRes = await db.execute(sql`
        SELECT * FROM license_keys WHERE key_value = ${input.licenseKey} LIMIT 1
      `);
      const license = lkRes.rows[0] as any;
      
      if (!license) {
        return reply.code(400).send({ error: 'Invalid license key' });
      }
      
      if (license.status === 'revoked' || license.status === 'expired') {
        return reply.code(403).send({ error: `License is ${license.status}` });
      }

      // Generate Device Certificate (ECDSA P-256)
      const { publicKey, privateKey } = generateKeyPairSync('ec', {
        namedCurve: 'prime256v1',
        publicKeyEncoding: { type: 'spki', format: 'pem' },
        privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      });

      const deviceId = randomUUID();

      // We do this in a transaction bypassing RLS, or we connect as superadmin because this is pre-auth
      // For now, raw query
      await db.execute(sql`BEGIN`);
      try {
        await db.execute(sql`
          INSERT INTO devices (
            id, tenant_id, outlet_id, name, fingerprint, device_pubkey, status
          ) VALUES (
            ${deviceId}, ${license.tenant_id}, ${license.outlet_id}, ${input.deviceLabel},
            ${input.fingerprint}, ${publicKey}, 'active'
          )
        `);

        await db.execute(sql`
          UPDATE license_keys 
          SET status = 'activated', activated_device_id = ${deviceId}
          WHERE id = ${license.id}
        `);
        
        await db.execute(sql`COMMIT`);
      } catch (err) {
        await db.execute(sql`ROLLBACK`);
        fastify.log.error(err);
        return reply.code(500).send({ error: 'Failed to activate device' });
      }

      return reply.send({
        device_id: deviceId,
        tenant_id: license.tenant_id,
        outlet_id: license.outlet_id,
        device_private_key: privateKey, // Sent once, stored securely on client
        device_public_key: publicKey,
      });
    }
  );
}
