import { defineConfig } from 'drizzle-kit';

// drizzle.config.ts uses DATABASE_DIRECT_URL (non-pooled) as required by plan Part 1.3.
// PgBouncer URL is used at runtime; direct URL is used only for migrations.
const directUrl = process.env['DATABASE_DIRECT_URL'];
if (directUrl === undefined || directUrl === '') {
  throw new Error('DATABASE_DIRECT_URL must be set to run migrations');
}

export default defineConfig({
  schema: './src/schema/index.ts',
  out: './migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: directUrl,
  },
  // Disable prepared statements — required for PgBouncer transaction mode (plan Part 1.3)
  verbose: true,
  strict: true,
});
