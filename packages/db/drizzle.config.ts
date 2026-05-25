import { defineConfig } from 'drizzle-kit';
import { getMigrationDatabaseUrl } from './src/load-env.ts';

// Uses DATABASE_DIRECT_URL (non-pooled) as required by plan Part 1.3.
// Loads ../../.env automatically; falls back to DATABASE_URL for local dev.
const directUrl = getMigrationDatabaseUrl();

export default defineConfig({
  schema: './src/schema/index.ts',
  out: './migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: directUrl,
  },
  verbose: true,
  strict: true,
});
