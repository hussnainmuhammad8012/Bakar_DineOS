import { describe, expect, it, vi } from 'vitest';
import type { getDb } from '@pos/db/client';
import { computeOutletScope } from './index.ts';

describe('computeOutletScope', () => {
  it('grants tenant-wide scope only to explicitly global roles', async () => {
    const db = {
      execute: vi.fn(),
    } as unknown as ReturnType<typeof getDb>;

    await expect(
      computeOutletScope(db, 'user-1', 'tenant-1', ['owner']),
    ).resolves.toBe('all');
    expect(db.execute).not.toHaveBeenCalled();
  });

  it('returns no outlet access when a scoped user has no assignments', async () => {
    const db = {
      execute: vi.fn().mockResolvedValue({ rows: [] }),
    } as unknown as ReturnType<typeof getDb>;

    await expect(
      computeOutletScope(db, 'user-1', 'tenant-1', ['store_keeper']),
    ).resolves.toEqual([]);
  });

  it('returns only explicitly assigned outlet IDs', async () => {
    const db = {
      execute: vi.fn().mockResolvedValue({
        rows: [{ outlet_id: 'outlet-1' }, { outlet_id: 'outlet-2' }],
      }),
    } as unknown as ReturnType<typeof getDb>;

    await expect(
      computeOutletScope(db, 'user-1', 'tenant-1', ['outlet_manager']),
    ).resolves.toEqual(['outlet-1', 'outlet-2']);
  });
});
