import type { FastifyInstance, FastifyRequest } from 'fastify';
import { getDb, sql } from '@pos/db/client';

export default async function versionsRoutes(fastify: FastifyInstance) {
  // GET /api/superadmin/v1/versions
  fastify.get('/', async (_request, reply) => {
    const db = getDb();
    const rows = await db.execute(sql`
      SELECT * FROM app_versions
      ORDER BY released_at DESC
    `);
    return reply.send({ data: rows.rows });
  });

  // POST /api/superadmin/v1/versions
  fastify.post('/', async (request: FastifyRequest, reply) => {
    const body = request.body as any;
    const db = getDb();

    await db.execute(sql`
      INSERT INTO app_versions (
        app_name, version_semver, release_channel, download_url, 
        release_notes, is_minimum_required, is_yanked
      ) VALUES (
        ${body.appName}, ${body.versionSemver}, ${body.releaseChannel}, 
        ${body.downloadUrl || null}, ${body.releaseNotes || null}, 
        ${body.isMinimumRequired || false}, false
      )
    `);

    return reply.code(201).send({ success: true });
  });

  // PATCH /api/superadmin/v1/versions/:id/yank
  fastify.patch('/:id/yank', async (request: FastifyRequest, reply) => {
    const { id } = request.params as any;
    const db = getDb();
    await db.execute(sql`
      UPDATE app_versions SET is_yanked = true WHERE id = ${id}
    `);
    return reply.send({ success: true });
  });
}
