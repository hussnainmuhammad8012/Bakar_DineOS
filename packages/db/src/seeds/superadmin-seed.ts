
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from '../schema/index.ts';
import bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import dotenv from 'dotenv';
import { join } from 'path';

// Load .env from root
dotenv.config({ path: join(process.cwd(), '../../.env') });

async function seed() {
  const connectionString = process.env['DATABASE_DIRECT_URL'] || process.env['DATABASE_URL'];
  if (!connectionString) {
    console.error('DATABASE_URL or DATABASE_DIRECT_URL is required');
    process.exit(1);
  }

  const pool = new pg.Pool({ connectionString });
  const db = drizzle(pool, { schema });

  console.log('🌱 Seeding Superadmin...');

  const email = 'admin@dine-os.com';
  const password = 'admin'; // Plain text for dev
  const passwordHash = await bcrypt.hash(password, 12);

  try {
    await db.insert(schema.superadminUsers).values({
      id: randomUUID(),
      email,
      passwordHash,
      fullName: 'Master Superadmin',
      role: 'superadmin',
      isActive: true,
    }).onConflictDoNothing();

    console.log('✅ Superadmin seeded successfully!');
    console.log(`   Email: ${email}`);
    console.log(`   Password: ${password}`);
  } catch (err) {
    console.error('❌ Error seeding superadmin:', err);
  } finally {
    await pool.end();
  }
}

seed();
