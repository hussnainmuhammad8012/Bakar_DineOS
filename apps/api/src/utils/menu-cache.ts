/**
 * Menu Version Cache (Task 20)
 * Part of D-003 Brand-Level Menu Manager
 *
 * Provides Redis-backed caching for menu snapshots with a 1-hour TTL.
 * Cache keys follow the pattern:
 *   menu:brand:{brandId}:active        → active published version snapshot
 *   menu:outlet:{outletId}:active      → merged snapshot with overrides
 *   menu:brand:{brandId}:versions      → version history list
 */

import { getRedis } from '../redis';
import { logger } from '@pos/logger';

const MENU_CACHE_TTL_SEC = 60 * 60; // 1 hour

export type CachedMenuBrand = {
  versionId: string;
  versionNumber: number;
  label: string;
  snapshotHash: string;
  snapshotJson: unknown;
  cachedAt: string;
};

export type CachedMenuOutlet = {
  versionId: string;
  versionNumber: number;
  snapshotHash: string;
  mergedSnapshot: unknown;   // brand snapshot merged with outlet overrides
  cachedAt: string;
};

// ── Brand-level active version cache ─────────────────────────────────────────

export async function getBrandMenuCache(brandId: string): Promise<CachedMenuBrand | null> {
  try {
    const redis = getRedis();
    const raw = await redis.get(`menu:brand:${brandId}:active`);
    if (!raw) return null;
    return JSON.parse(raw) as CachedMenuBrand;
  } catch (err) {
    logger.warn({ err, brandId }, '[menu-cache] Failed to read brand menu cache');
    return null;
  }
}

export async function setBrandMenuCache(brandId: string, data: CachedMenuBrand): Promise<void> {
  try {
    const redis = getRedis();
    await redis.set(
      `menu:brand:${brandId}:active`,
      JSON.stringify(data),
      'EX',
      MENU_CACHE_TTL_SEC
    );
  } catch (err) {
    logger.warn({ err, brandId }, '[menu-cache] Failed to write brand menu cache');
  }
}

export async function invalidateBrandMenuCache(brandId: string): Promise<void> {
  try {
    const redis = getRedis();
    await Promise.all([
      redis.del(`menu:brand:${brandId}:active`),
      redis.del(`menu:brand:${brandId}:versions`),
    ]);
    logger.debug({ brandId }, '[menu-cache] Invalidated brand menu cache');
  } catch (err) {
    logger.warn({ err, brandId }, '[menu-cache] Failed to invalidate brand menu cache');
  }
}

// ── Outlet-level merged snapshot cache ───────────────────────────────────────

export async function getOutletMenuCache(outletId: string): Promise<CachedMenuOutlet | null> {
  try {
    const redis = getRedis();
    const raw = await redis.get(`menu:outlet:${outletId}:active`);
    if (!raw) return null;
    return JSON.parse(raw) as CachedMenuOutlet;
  } catch (err) {
    logger.warn({ err, outletId }, '[menu-cache] Failed to read outlet menu cache');
    return null;
  }
}

export async function setOutletMenuCache(outletId: string, data: CachedMenuOutlet): Promise<void> {
  try {
    const redis = getRedis();
    await redis.set(
      `menu:outlet:${outletId}:active`,
      JSON.stringify(data),
      'EX',
      MENU_CACHE_TTL_SEC
    );
  } catch (err) {
    logger.warn({ err, outletId }, '[menu-cache] Failed to write outlet menu cache');
  }
}

export async function invalidateOutletMenuCache(outletId: string): Promise<void> {
  try {
    const redis = getRedis();
    await redis.del(`menu:outlet:${outletId}:active`);
    logger.debug({ outletId }, '[menu-cache] Invalidated outlet menu cache');
  } catch (err) {
    logger.warn({ err, outletId }, '[menu-cache] Failed to invalidate outlet menu cache');
  }
}

// ── Version history list cache ────────────────────────────────────────────────

export async function getBrandVersionListCache(brandId: string): Promise<unknown[] | null> {
  try {
    const redis = getRedis();
    const raw = await redis.get(`menu:brand:${brandId}:versions`);
    if (!raw) return null;
    return JSON.parse(raw) as unknown[];
  } catch (err) {
    logger.warn({ err, brandId }, '[menu-cache] Failed to read version list cache');
    return null;
  }
}

export async function setBrandVersionListCache(brandId: string, versions: unknown[]): Promise<void> {
  try {
    const redis = getRedis();
    await redis.set(
      `menu:brand:${brandId}:versions`,
      JSON.stringify(versions),
      'EX',
      MENU_CACHE_TTL_SEC
    );
  } catch (err) {
    logger.warn({ err, brandId }, '[menu-cache] Failed to write version list cache');
  }
}
