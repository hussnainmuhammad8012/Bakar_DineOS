/**
 * B-037 — License key activation with SERIALIZABLE isolation
 *
 * Prevents two devices from racing to activate the same license key.
 * Uses SELECT ... FOR UPDATE on the license_keys row to serialize
 * concurrent activations. Second device gets 409 Conflict.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { withTenant, sql } from '@pos/db/client';
import { randomUUID } from 'crypto';
import { writeAuditLog } from '@pos/auth';

export default async function deviceActivationRoutes(fastify: FastifyInstance) {
  /**
   * POST /api/v1/devices/activate
   *
   * Body: { license_key: string, device_name: string, device_fingerprint: string }
   *
   * 1. SELECT ... FOR UPDATE on license_keys to lock the row.
   * 2. Check if already activated (has device_id).
   * 3. If not, create device + link to license key.
   * 4. Return device credentials.
   */
  fastify.post('/activate', async (request: FastifyRequest, reply) => {
    const body = (request as any).body as {
      license_key: string;
      device_name: string;
      device_fingerprint: string;
    };

    if (!body.license_key || !body.device_fingerprint) {
      return reply.code(400).send({
        error: { code: 'INVALID_BODY', message: 'license_key and device_fingerprint required' },
      });
    }

    // Use raw pool to avoid needing an auth context for activation
    const pool = (fastify as any).pg ?? (fastify as any).db;
    const client = await pool.connect();

    try {
      // BEGIN SERIALIZABLE to prevent race conditions (B-037)
      await client.query('BEGIN ISOLATION LEVEL SERIALIZABLE');

      // Lock the license key row — second concurrent request blocks here
      const keyResult = await client.query(
        `SELECT id, tenant_id, device_id, max_activations, current_activations,
                is_revoked, expires_at
         FROM license_keys
         WHERE key_value = $1
         FOR UPDATE`,
        [body.license_key],
      );

      if (keyResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return reply.code(404).send({
          error: { code: 'LICENSE_KEY_NOT_FOUND', message: 'Invalid license key.' },
        });
      }

      const key = keyResult.rows[0];

      // Check if key is revoked
      if (key.is_revoked) {
        await client.query('ROLLBACK');
        return reply.code(403).send({
          error: { code: 'LICENSE_KEY_REVOKED', message: 'This license key has been revoked.' },
        });
      }

      // Check if key is expired
      if (key.expires_at && new Date(key.expires_at) < new Date()) {
        await client.query('ROLLBACK');
        return reply.code(403).send({
          error: { code: 'LICENSE_KEY_EXPIRED', message: 'This license key has expired.' },
        });
      }

      // Check if max activations reached
      if (key.current_activations >= key.max_activations) {
        await client.query('ROLLBACK');
        return reply.code(409).send({
          error: {
            code: 'LICENSE_KEY_EXHAUSTED',
            message: `Maximum activations (${key.max_activations}) reached for this license key.`,
          },
        });
      }

      // Check if this fingerprint is already activated with this key
      const existingDevice = await client.query(
        `SELECT id FROM devices
         WHERE license_key_id = $1 AND device_fingerprint = $2
         LIMIT 1`,
        [key.id, body.device_fingerprint],
      );

      if (existingDevice.rows.length > 0) {
        await client.query('ROLLBACK');
        return reply.code(409).send({
          error: {
            code: 'DEVICE_ALREADY_ACTIVATED',
            message: 'This device is already activated with this license key.',
            device_id: existingDevice.rows[0].id,
          },
        });
      }

      // Create the device
      const deviceId = randomUUID();
      await client.query(
        `INSERT INTO devices (id, tenant_id, outlet_id, license_key_id, device_name,
                              device_fingerprint, is_active, activated_at)
         VALUES ($1, $2, (SELECT outlet_id FROM license_keys WHERE id = $3), $3, $4, $5, true, NOW())`,
        [deviceId, key.tenant_id, key.id, body.device_name, body.device_fingerprint],
      );

      // Increment activation counter
      await client.query(
        `UPDATE license_keys
         SET current_activations = current_activations + 1,
             last_activated_at = NOW()
         WHERE id = $1`,
        [key.id],
      );

      // Audit log
      await client.query(
        `INSERT INTO audit_logs (id, tenant_id, actor_type, actor_id, module, action,
                                 resource_type, resource_id, after_state, occurred_at)
         VALUES ($1, $2, 'device', $3, 'devices', 'activate', 'device', $3, $4, NOW())`,
        [
          randomUUID(),
          key.tenant_id,
          deviceId,
          JSON.stringify({
            device_name: body.device_name,
            license_key_id: key.id,
            activation_number: key.current_activations + 1,
          }),
        ],
      );

      await client.query('COMMIT');

      return reply.code(201).send({
        device_id: deviceId,
        tenant_id: key.tenant_id,
        message: 'Device activated successfully.',
      });
    } catch (err: any) {
      await client.query('ROLLBACK');

      // Handle serialization failure (concurrent activation race)
      if (err.code === '40001') {
        return reply.code(409).send({
          error: {
            code: 'ACTIVATION_CONFLICT',
            message: 'Another activation is in progress. Please retry.',
          },
        });
      }

      throw err;
    } finally {
      client.release();
    }
  });
}
