/**
 * SQLite database manager for POS main process (Part 7.1)
 *
 * Uses better-sqlite3 (synchronous, single-writer).
 * Key derivation: PBKDF2(licenseKey + deviceFingerprint + pepper, 250000).
 * Pragmas: WAL mode, synchronous=NORMAL, mmap, foreign_keys ON.
 * Migration runner uses PRAGMA user_version for tracking.
 */
import Database from 'better-sqlite3';
import { createHash, pbkdf2Sync } from 'crypto';
import { app } from 'electron';
import { join } from 'path';
import { readFileSync, readdirSync, existsSync, mkdirSync } from 'fs';

// The pepper is compiled into the binary — never stored with the DB.
const KEY_PEPPER = 'pos-platform-pk-db-pepper-v1';

let db: Database.Database | null = null;

export function deriveDbKey(licenseKey: string, deviceFingerprint: string): string {
  const salt = `${licenseKey}:${deviceFingerprint}:${KEY_PEPPER}`;
  const key = pbkdf2Sync(salt, KEY_PEPPER, 250000, 32, 'sha256');
  return `x'${key.toString('hex')}'`;
}

export function openDatabase(outletCode: string, deviceId: string, licenseKey: string, fingerprint: string): Database.Database {
  const userDataPath = app.getPath('userData');
  const dbDir = join(userDataPath, outletCode, deviceId);
  if (!existsSync(dbDir)) mkdirSync(dbDir, { recursive: true });

  const dbPath = join(dbDir, 'pos.db');
  const sqliteDb = new Database(dbPath);

  // Apply SQLCipher key (if using better-sqlite3-multiple-ciphers)
  // const key = deriveDbKey(licenseKey, fingerprint);
  // sqliteDb.pragma(`key = ${key}`);

  // Performance pragmas (Part 5.1)
  sqliteDb.pragma('journal_mode = WAL');
  sqliteDb.pragma('synchronous = NORMAL');
  sqliteDb.pragma('temp_store = MEMORY');
  sqliteDb.pragma('mmap_size = 67108864');
  sqliteDb.pragma('foreign_keys = ON');

  runMigrations(sqliteDb);

  db = sqliteDb;
  return sqliteDb;
}

function runMigrations(sqliteDb: Database.Database) {
  const currentVersion = (sqliteDb.pragma('user_version', { simple: true }) as number) ?? 0;
  const migrationsDir = join(__dirname, '../../migrations/sqlite');

  if (!existsSync(migrationsDir)) {
    console.warn('[DB] No migrations directory found at', migrationsDir);
    return;
  }

  const migrationFiles = readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .sort();

  for (const file of migrationFiles) {
    const versionMatch = file.match(/^(\d+)_/);
    if (!versionMatch) continue;
    const fileVersion = parseInt(versionMatch[1]!, 10);
    if (fileVersion <= currentVersion) continue;

    const sql = readFileSync(join(migrationsDir, file), 'utf-8');
    const runMigration = sqliteDb.transaction(() => {
      // Filter out the user_version pragma (it must be set after transaction)
      const statementsWithoutVersion = sql
        .replace(/PRAGMA user_version\s*=\s*\d+;/gi, '')
        .split(';')
        .map(s => s.trim())
        .filter(s => s.length > 0);

      for (const stmt of statementsWithoutVersion) {
        console.log(`[DB] Executing migration statement: ${stmt.substring(0, 50)}...`);
        sqliteDb.exec(stmt + ';');
      }
    });
    runMigration();
    sqliteDb.pragma(`user_version = ${fileVersion}`);
    console.log(`[DB] Applied migration: ${file}`);
  }
}

export function getDb(): Database.Database {
  if (!db) throw new Error('Database not initialized. Call openDatabase() first.');
  return db;
}

/** Periodic WAL checkpoint after each sync push (Part 5.7) */
export function checkpointWal(): void {
  if (db) {
    db.pragma('wal_checkpoint(TRUNCATE)');
  }
}

/** Integrity check at boot (Part 5.4 scenario 8) */
export function checkIntegrity(): 'ok' | 'error' {
  if (!db) return 'error';
  const result = db.pragma('integrity_check', { simple: true }) as string;
  return result === 'ok' ? 'ok' : 'error';
}

/** Cleanup old rows to maintain size cap (Part 5.1) */
export function runCleanup(): void {
  if (!db) return;
  const twentyFourHoursAgo = Date.now() - 24 * 60 * 60 * 1000;
  const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;

  db.prepare(`DELETE FROM audit_logs_local WHERE created_at < ? AND sync_status = 'synced'`).run(twentyFourHoursAgo);
  db.prepare(`
    DELETE FROM orders_local
    WHERE created_at < ? AND synced_at IS NOT NULL AND sync_status = 'synced'
  `).run(thirtyDaysAgo);
  db.exec('VACUUM');
}

/** Periodic backup (Part 5.1) */
export function backupDatabase(outletCode: string, deviceId: string): void {
  if (!db) return;
  const userDataPath = app.getPath('userData');
  const dbDir = join(userDataPath, outletCode, deviceId);
  const backupPath = join(dbDir, `pos.db.bak.${Date.now()}`);
  db.backup(backupPath).catch(err => console.error('[DB] Backup failed:', err));
}
