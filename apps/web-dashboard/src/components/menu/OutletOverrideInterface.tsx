'use client';

/**
 * Outlet Override Interface
 * Part of D-003 Brand-Level Menu Manager
 *
 * Outlet managers can override prices per platform or hide items entirely.
 * Platforms: restaurant | foodpanda | cheetay | careem | own_app
 */

import { useState, useEffect, useCallback } from 'react';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  EyeOff,
  Eye,
  RotateCcw,
  Save,
  Search,
  ChevronDown,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  Tag,
} from 'lucide-react';

const PLATFORMS = [
  { key: 'restaurant', label: 'Dine-in' },
  { key: 'foodpanda', label: 'Foodpanda' },
  { key: 'cheetay', label: 'Cheetay' },
  { key: 'careem', label: 'Careem' },
  { key: 'own_app', label: 'Own App' },
] as const;

type Platform = (typeof PLATFORMS)[number]['key'];

interface BrandMenuItem {
  id: string;
  name: string;
  description?: string;
  basePricePkr: number;
  sku?: string;
  categoryName: string;
  hasVariants: boolean;
  variants?: BrandVariant[];
  platformPrices: Record<Platform, number>; // brand-level prices per platform
}

interface BrandVariant {
  id: string;
  name: string;
  pricePkr: number;
  platformPrices: Record<Platform, number>;
}

interface Override {
  id: string;
  menuItemId: string;
  variantId?: string;
  platform: Platform;
  overridePricePkr: number;
  isHidden: boolean;
}

interface OutletOverrideInterfaceProps {
  outletId: string;
}

export function OutletOverrideInterface({ outletId }: OutletOverrideInterfaceProps) {
  const [items, setItems] = useState<BrandMenuItem[]>([]);
  const [overrides, setOverrides] = useState<Override[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [pendingChanges, setPendingChanges] = useState<
    Record<string, { price?: number; platform?: Platform; variantId?: string }>
  >({});
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    loadData();
  }, [outletId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [menuRes, overridesRes] = await Promise.all([
        apiClient.get<{ data: BrandMenuItem[] }>(`/outlets/${outletId}/menu/current`),
        apiClient.get<{ data: Override[] }>(`/outlets/${outletId}/menu/overrides`),
      ]);
      setItems(menuRes.data);
      setOverrides(overridesRes.data);
    } catch (err) {
      console.error('Failed to load override data:', err);
    } finally {
      setLoading(false);
    }
  };

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3000);
  };

  const getOverride = useCallback(
    (itemId: string, platform: Platform, variantId?: string) =>
      overrides.find(
        (o) =>
          o.menuItemId === itemId &&
          o.platform === platform &&
          (variantId ? o.variantId === variantId : !o.variantId)
      ),
    [overrides]
  );

  const isHidden = useCallback(
    (itemId: string) => overrides.some((o) => o.menuItemId === itemId && o.isHidden),
    [overrides]
  );

  const toggleHide = async (itemId: string, itemName: string) => {
    const hidden = isHidden(itemId);
    const key = `hide-${itemId}`;
    try {
      setSavingId(key);
      if (hidden) {
        // Find and delete hide override
        const hideOverride = overrides.find((o) => o.menuItemId === itemId && o.isHidden);
        if (hideOverride) {
          await apiClient.delete(`/outlets/${outletId}/menu/overrides/${hideOverride.id}`);
          setOverrides((prev) => prev.filter((o) => o.id !== hideOverride.id));
        }
        showToast('success', `${itemName} is now visible.`);
      } else {
        const res = await apiClient.post<{ data: Override }>(
          `/outlets/${outletId}/menu/overrides`,
          { menuItemId: itemId, isHidden: true }
        );
        setOverrides((prev) => [...prev, res.data]);
        showToast('success', `${itemName} is now hidden.`);
      }
    } catch (err: any) {
      showToast('error', err.message || 'Failed to toggle visibility');
    } finally {
      setSavingId(null);
    }
  };

  const saveOverride = async (
    itemId: string,
    platform: Platform,
    price: number,
    variantId?: string
  ) => {
    const changeKey = `${itemId}-${platform}${variantId ? `-${variantId}` : ''}`;
    if (price < 0) {
      showToast('error', 'Price cannot be negative.');
      return;
    }
    try {
      setSavingId(changeKey);
      const existing = getOverride(itemId, platform, variantId);
      if (existing) {
        await apiClient.delete(`/outlets/${outletId}/menu/overrides/${existing.id}`);
        setOverrides((prev) => prev.filter((o) => o.id !== existing.id));
      }
      const res = await apiClient.post<{ data: Override }>(`/outlets/${outletId}/menu/overrides`, {
        menuItemId: itemId,
        variantId,
        platform,
        overridePricePkr: price,
      });
      setOverrides((prev) => [...prev, res.data]);
      showToast('success', 'Price override saved.');
    } catch (err: any) {
      showToast('error', err.message || 'Failed to save override');
    } finally {
      setSavingId(null);
    }
  };

  const resetOverride = async (itemId: string, platform: Platform, variantId?: string) => {
    const existing = getOverride(itemId, platform, variantId);
    if (!existing) return;
    const changeKey = `reset-${itemId}-${platform}${variantId ? `-${variantId}` : ''}`;
    try {
      setSavingId(changeKey);
      await apiClient.delete(`/outlets/${outletId}/menu/overrides/${existing.id}`);
      setOverrides((prev) => prev.filter((o) => o.id !== existing.id));
      showToast('success', 'Override reset to brand price.');
    } catch (err: any) {
      showToast('error', err.message || 'Failed to reset override');
    } finally {
      setSavingId(null);
    }
  };

  const toggleExpand = (itemId: string) => {
    setExpandedItems((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  };

  const filteredItems = items.filter(
    (item) =>
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.sku?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.categoryName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const overrideCount = overrides.filter((o) => !o.isHidden).length;
  const hiddenCount = overrides.filter((o) => o.isHidden).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-600 border-t-brand-400" />
          <p className="text-sm text-slate-400">Loading menu overrides...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toast notification */}
      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-brand border px-4 py-3 shadow-lg transition-all ${
            toast.type === 'success'
              ? 'border-green-500/40 bg-green-500/15 text-green-300'
              : 'border-red-500/40 bg-red-500/15 text-red-300'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertCircle className="h-4 w-4" />
          )}
          <span className="text-sm">{toast.message}</span>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-brand border border-slate-700/40 bg-slate-800/40 p-4 text-center">
          <p className="text-2xl font-bold text-slate-100">{items.length}</p>
          <p className="text-xs text-slate-400 mt-1">Total Items</p>
        </div>
        <div className="rounded-brand border border-brand-500/30 bg-brand-500/10 p-4 text-center">
          <p className="text-2xl font-bold text-brand-300">{overrideCount}</p>
          <p className="text-xs text-brand-400/70 mt-1">Price Overrides</p>
        </div>
        <div className="rounded-brand border border-slate-700/40 bg-slate-800/40 p-4 text-center">
          <p className="text-2xl font-bold text-slate-400">{hiddenCount}</p>
          <p className="text-xs text-slate-500 mt-1">Hidden Items</p>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
        <input
          type="text"
          placeholder="Search items by name, SKU, or category..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="input w-full pl-9"
        />
      </div>

      <p className="text-xs text-slate-500">
        Showing {filteredItems.length} of {items.length} items
      </p>

      {/* Items list */}
      <div className="space-y-3">
        {filteredItems.map((item) => {
          const hidden = isHidden(item.id);
          const hasOverrides = overrides.some(
            (o) => o.menuItemId === item.id && !o.isHidden
          );
          const expanded = expandedItems.has(item.id);

          return (
            <Card
              key={item.id}
              className={`transition-opacity ${hidden ? 'opacity-50' : ''}`}
            >
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {item.hasVariants && (
                      <button
                        onClick={() => toggleExpand(item.id)}
                        className="text-slate-400 hover:text-slate-200"
                      >
                        {expanded ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </button>
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <CardTitle className="text-sm font-semibold text-slate-100">
                          {item.name}
                        </CardTitle>
                        {hasOverrides && (
                          <Badge variant="secondary" className="bg-brand-500/20 text-brand-300 text-xs">
                            <Tag className="h-3 w-3 mr-1" />
                            Overrides
                          </Badge>
                        )}
                        {hidden && (
                          <Badge variant="secondary" className="bg-slate-700/60 text-slate-400 text-xs">
                            <EyeOff className="h-3 w-3 mr-1" />
                            Hidden
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">{item.categoryName}</p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => toggleHide(item.id, item.name)}
                    disabled={savingId === `hide-${item.id}`}
                    className={`gap-1 text-xs ${
                      hidden
                        ? 'border-brand-500/40 text-brand-400 hover:bg-brand-500/10'
                        : 'text-slate-400'
                    }`}
                  >
                    {hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    {hidden ? 'Unhide' : 'Hide Item'}
                  </Button>
                </div>
              </CardHeader>

              {/* Platform price grid (only for non-variant items, or base item) */}
              {!item.hasVariants && !hidden && (
                <CardContent className="pt-0">
                  <PlatformPriceGrid
                    item={item}
                    overrides={overrides}
                    savingId={savingId}
                    onSave={(platform, price) => saveOverride(item.id, platform, price)}
                    onReset={(platform) => resetOverride(item.id, platform)}
                    getOverride={(platform) => getOverride(item.id, platform)}
                  />
                </CardContent>
              )}

              {/* Variants (expanded) */}
              {item.hasVariants && expanded && !hidden && (
                <CardContent className="pt-0 space-y-4">
                  {item.variants?.map((variant) => (
                    <div
                      key={variant.id}
                      className="rounded-brand border border-slate-700/40 bg-slate-800/30 p-3"
                    >
                      <p className="text-xs font-semibold text-slate-300 mb-3">
                        Variant: {variant.name}
                      </p>
                      <PlatformPriceGrid
                        item={{ ...item, platformPrices: variant.platformPrices }}
                        overrides={overrides}
                        savingId={savingId}
                        onSave={(platform, price) =>
                          saveOverride(item.id, platform, price, variant.id)
                        }
                        onReset={(platform) => resetOverride(item.id, platform, variant.id)}
                        getOverride={(platform) => getOverride(item.id, platform, variant.id)}
                      />
                    </div>
                  ))}
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>

      {filteredItems.length === 0 && (
        <div className="text-center py-12 text-slate-400">
          <p>No items found matching your search.</p>
        </div>
      )}
    </div>
  );
}

/* ─── Platform Price Grid Sub-component ─── */

interface PlatformPriceGridProps {
  item: Pick<BrandMenuItem, 'basePricePkr' | 'platformPrices'>;
  overrides: Override[];
  savingId: string | null;
  onSave: (platform: Platform, price: number) => Promise<void>;
  onReset: (platform: Platform) => Promise<void>;
  getOverride: (platform: Platform) => Override | undefined;
}

function PlatformPriceGrid({
  item,
  savingId,
  onSave,
  onReset,
  getOverride,
}: PlatformPriceGridProps) {
  const [editingPlatform, setEditingPlatform] = useState<Platform | null>(null);
  const [editPrice, setEditPrice] = useState('');

  const handleEdit = (platform: Platform, brandPrice: number) => {
    const existing = getOverride(platform);
    setEditPrice(String(existing ? existing.overridePricePkr : brandPrice));
    setEditingPlatform(platform);
  };

  const handleSave = async (platform: Platform) => {
    const price = parseFloat(editPrice);
    if (isNaN(price) || price < 0) return;
    await onSave(platform, price);
    setEditingPlatform(null);
  };

  return (
    <div className="grid grid-cols-5 gap-2">
      {PLATFORMS.map(({ key: platform, label }) => {
        const brandPrice = item.platformPrices?.[platform] ?? item.basePricePkr;
        const override = getOverride(platform);
        const isEditing = editingPlatform === platform;
        const hasOverride = !!override;
        const saveKey = `${platform}`;

        return (
          <div
            key={platform}
            className={`rounded-brand border p-2 text-center transition-all ${
              hasOverride
                ? 'border-brand-500/40 bg-brand-500/10'
                : 'border-slate-700/40 bg-slate-800/20'
            }`}
          >
            <p className="text-xs font-medium text-slate-400 mb-1">{label}</p>

            {isEditing ? (
              <div className="space-y-1">
                <Input
                  type="number"
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  className="h-7 text-xs text-center px-1"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSave(platform);
                    if (e.key === 'Escape') setEditingPlatform(null);
                  }}
                />
                <div className="flex gap-1">
                  <button
                    onClick={() => handleSave(platform)}
                    className="flex-1 rounded bg-brand-500 text-black text-xs py-0.5 hover:bg-brand-400"
                  >
                    <Save className="h-3 w-3 mx-auto" />
                  </button>
                  <button
                    onClick={() => setEditingPlatform(null)}
                    className="flex-1 rounded bg-slate-700 text-slate-300 text-xs py-0.5 hover:bg-slate-600"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ) : (
              <>
                {hasOverride ? (
                  <>
                    <p className="text-xs text-slate-500 line-through">
                      PKR {brandPrice.toLocaleString()}
                    </p>
                    <p className="text-sm font-bold text-brand-300">
                      PKR {override!.overridePricePkr.toLocaleString()}
                    </p>
                  </>
                ) : (
                  <p className="text-sm font-semibold text-slate-200">
                    PKR {brandPrice.toLocaleString()}
                  </p>
                )}
                <div className="flex gap-1 mt-1.5 justify-center">
                  <button
                    onClick={() => handleEdit(platform, brandPrice)}
                    className="rounded bg-slate-700/60 px-1.5 py-0.5 text-xs text-slate-300 hover:bg-slate-600"
                  >
                    Override
                  </button>
                  {hasOverride && (
                    <button
                      onClick={() => onReset(platform)}
                      className="rounded bg-slate-700/60 px-1 py-0.5 text-slate-400 hover:text-slate-200 hover:bg-slate-600"
                      title="Reset to brand price"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
