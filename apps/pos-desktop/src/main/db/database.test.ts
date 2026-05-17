import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { openDatabase, getDb, checkIntegrity, checkpointWal } from './database.ts';
import fs from 'fs';
import path from 'path';

// Mock electron app
vi.mock('electron', () => ({
  app: {
    getPath: vi.fn().mockReturnValue('./test-data')
  }
}));

describe('POS Desktop Local Database Integration Tests', () => {
  const testDbDir = './test-data/TEST_OUTLET/TEST_DEVICE';
  const testDbPath = path.join(testDbDir, 'pos.db');

  beforeEach(() => {
    // Clean up before test
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
    if (fs.existsSync(testDbPath + '-wal')) fs.unlinkSync(testDbPath + '-wal');
    if (fs.existsSync(testDbPath + '-shm')) fs.unlinkSync(testDbPath + '-shm');
  });

  afterEach(() => {
    // Try to close db and clean up
    try {
      const db = getDb();
      if (db) db.close();
    } catch (e) {
      // Ignored
    }
  });

  it('opens a new database and creates necessary pragmas', () => {
    const db = openDatabase('TEST_OUTLET', 'TEST_DEVICE', 'license', 'fingerprint');
    
    expect(db).toBeDefined();
    
    // Check pragmas
    const journalMode = db.pragma('journal_mode', { simple: true });
    expect(journalMode).toBe('wal');

    const integrity = checkIntegrity();
    expect(integrity).toBe('ok');
  });

  it('can perform database checkpoint without crashing', () => {
    const db = openDatabase('TEST_OUTLET', 'TEST_DEVICE', 'license', 'fingerprint');
    
    // Create a dummy table and insert
    db.exec(`CREATE TABLE test_table (id INTEGER PRIMARY KEY, value TEXT)`);
    db.prepare(`INSERT INTO test_table (value) VALUES (?)`).run('hello');
    
    // Checkpoint
    checkpointWal();
    
    const row = db.prepare(`SELECT value FROM test_table`).get() as any;
    expect(row.value).toBe('hello');
  });
});
