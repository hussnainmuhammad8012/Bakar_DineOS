/**
 * useTaxEngine — POS-008
 *
 * Wires @pos/tax-engine's calculateOrder() into the active order store.
 * Replaces the manual math in activeOrderStore with server-identical calculations.
 *
 * Auto-recalculates whenever items, order_type, or discount_pct change.
 * Falls back to store arithmetic if the engine package is unavailable.
 */
import { useEffect, useCallback, useRef } from 'react';
import { useActiveOrderStore } from '../stores/activeOrderStore.ts';

// Lazy import — tax-engine may not be bundled in all environments
let calculateOrder: ((input: any, ctx: any) => any) | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const mod = require('@pos/tax-engine');
  calculateOrder = mod.calculateOrder ?? mod.default?.calculateOrder ?? null;
} catch {
  calculateOrder = null;
}

export function useTaxEngine() {
  const lastInputRef = useRef<string>('');

  const recalculate = useCallback(async () => {
    const { order } = useActiveOrderStore.getState();

    // Fingerprint to avoid redundant recalcs
    const fingerprint = JSON.stringify({
      items: order.items.map((i) => ({ id: i.id, qty: i.qty, unit_price: i.unit_price })),
      order_type: order.order_type,
      discount_pct: order.discount_pct,
      platform_pricing: order.platform_pricing,
    });
    if (fingerprint === lastInputRef.current) return;
    lastInputRef.current = fingerprint;

    if (!calculateOrder) return; // Fallback: store arithmetic remains

    try {
      // Fetch outlet tax profile via IPC
      const taxProfile = await window.pos
        .invoke('pos:tax:get_profile', {
          outlet_id: order.outlet_id,
          order_type: order.order_type,
        })
        .catch(() => ({ gst_pct: 0, service_charge_pct: 0 }));

      const input = {
        items: order.items.map((item) => ({
          id: item.id,
          menu_item_id: item.menu_item_id,
          variant_id: item.variant_id,
          qty: item.qty,
          unit_price: item.unit_price,
          modifiers: item.modifiers,
        })),
        order_type: order.order_type,
        discount_pct: order.discount_pct,
        platform_pricing: order.platform_pricing ?? 'standard',
      };

      const ctx = {
        gst_pct: taxProfile.gst_pct ?? 0,
        service_charge_pct: taxProfile.service_charge_pct ?? 0,
        rounding_strategy: 'round' as const,
      };

      const result = calculateOrder(input, ctx);

      // Write computed totals back to store
      useActiveOrderStore.getState().setComputedTotals({
        subtotal: result.subtotal,
        discount_amount: result.discount_amount,
        gst_amount: result.gst_amount,
        service_charge_amount: result.service_charge_amount,
        total: result.total,
        gst_pct: ctx.gst_pct,
        service_charge_pct: ctx.service_charge_pct,
      });
    } catch {
      // Silent fallback — store arithmetic remains
    }
  }, []);

  // Auto-recalculate on relevant order changes
  useEffect(() => {
    const unsubscribe = useActiveOrderStore.subscribe(
      (state) => ({
        items: state.order.items,
        order_type: state.order.order_type,
        discount_pct: state.order.discount_pct,
        platform_pricing: state.order.platform_pricing,
      }),
      () => { recalculate(); },
      { equalityFn: (a, b) => JSON.stringify(a) === JSON.stringify(b) }
    );
    return unsubscribe;
  }, [recalculate]);

  return { recalculate };
}
