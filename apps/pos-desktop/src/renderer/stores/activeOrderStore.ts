/**
 * activeOrderStore — the order being built (Part 7.2)
 */
import { create } from 'zustand';

export interface CartItem {
  id: string;         // ULID of the order_item
  menu_item_id: string;
  variant_id: string | null;
  name: string;
  qty: number;
  unit_price: number;
  modifiers: { modifier_id: string; name: string; price: number }[];
  special_instructions: string | null;
  lineTotal: number;
}

export interface ActiveOrder {
  id: string | null;        // ULID, null if not yet persisted
  outlet_id: string;
  business_day_id: string;
  register_id: string;
  order_type: 'dine_in' | 'takeaway' | 'delivery' | 'advance' | 'catering';
  table_id: string | null;
  waiter_user_id: string | null;
  customer_id: string | null;
  platform_pricing: string;
  menu_version_id: string;
  items: CartItem[];
  discount_pct: number;
  gst_pct: number;
  service_charge_pct: number;
  remarks: string | null;
  // Computed
  subtotal: number;
  discountAmount: number;
  gstAmount: number;
  serviceChargeAmount: number;
  total: number;
}

const emptyOrder = (outlet_id = '', business_day_id = '', register_id = '', menu_version_id = ''): ActiveOrder => ({
  id: null,
  outlet_id,
  business_day_id,
  register_id,
  order_type: 'dine_in',
  table_id: null,
  waiter_user_id: null,
  customer_id: null,
  platform_pricing: 'restaurant',
  menu_version_id,
  items: [],
  discount_pct: 0,
  gst_pct: 16,
  service_charge_pct: 0,
  remarks: null,
  subtotal: 0,
  discountAmount: 0,
  gstAmount: 0,
  serviceChargeAmount: 0,
  total: 0,
});

function computeTotals(order: ActiveOrder): Pick<ActiveOrder, 'subtotal' | 'discountAmount' | 'gstAmount' | 'serviceChargeAmount' | 'total'> {
  const subtotal = order.items.reduce((sum, i) => sum + i.lineTotal, 0);
  const discountAmount = subtotal * (order.discount_pct / 100);
  const afterDiscount = subtotal - discountAmount;
  const gstAmount = afterDiscount * (order.gst_pct / 100);
  const serviceChargeAmount = afterDiscount * (order.service_charge_pct / 100);
  const total = afterDiscount + gstAmount + serviceChargeAmount;
  return { subtotal, discountAmount, gstAmount, serviceChargeAmount, total };
}

interface ActiveOrderState {
  order: ActiveOrder;
  init: (outlet_id: string, business_day_id: string, register_id: string, menu_version_id: string) => void;
  addItem: (item: Omit<CartItem, 'lineTotal'>) => void;
  removeItem: (itemId: string) => void;
  updateQty: (itemId: string, qty: number) => void;
  setOrderType: (type: ActiveOrder['order_type']) => void;
  setTable: (table_id: string | null) => void;
  setWaiter: (waiter_id: string | null) => void;
  setDiscount: (pct: number) => void;
  setRemarks: (remarks: string) => void;
  setPlatform: (platform: string) => void;
  setOrderId: (id: string) => void;
  clear: () => void;
}

export const useActiveOrderStore = create<ActiveOrderState>()((set, get) => ({
  order: emptyOrder(),

  init: (outlet_id, business_day_id, register_id, menu_version_id) =>
    set({ order: emptyOrder(outlet_id, business_day_id, register_id, menu_version_id) }),

  addItem: (item) =>
    set((state) => {
      const lineTotal = (item.unit_price + item.modifiers.reduce((s, m) => s + m.price, 0)) * item.qty;
      const newItems = [...state.order.items, { ...item, lineTotal }];
      const updated = { ...state.order, items: newItems };
      return { order: { ...updated, ...computeTotals(updated) } };
    }),

  removeItem: (itemId) =>
    set((state) => {
      const newItems = state.order.items.filter(i => i.id !== itemId);
      const updated = { ...state.order, items: newItems };
      return { order: { ...updated, ...computeTotals(updated) } };
    }),

  updateQty: (itemId, qty) =>
    set((state) => {
      const newItems = state.order.items.map(i => {
        if (i.id !== itemId) return i;
        const lineTotal = (i.unit_price + i.modifiers.reduce((s, m) => s + m.price, 0)) * qty;
        return { ...i, qty, lineTotal };
      });
      const updated = { ...state.order, items: newItems };
      return { order: { ...updated, ...computeTotals(updated) } };
    }),

  setOrderType: (type) => set(s => ({ order: { ...s.order, order_type: type } })),
  setTable: (table_id) => set(s => ({ order: { ...s.order, table_id } })),
  setWaiter: (waiter_id) => set(s => ({ order: { ...s.order, waiter_user_id: waiter_id } })),
  setDiscount: (pct) => set(s => {
    const updated = { ...s.order, discount_pct: pct };
    return { order: { ...updated, ...computeTotals(updated) } };
  }),
  setRemarks: (remarks) => set(s => ({ order: { ...s.order, remarks } })),
  setPlatform: (platform) => set(s => ({ order: { ...s.order, platform_pricing: platform } })),
  setOrderId: (id) => set(s => ({ order: { ...s.order, id } })),
  clear: () => set(s => ({ order: emptyOrder(s.order.outlet_id, s.order.business_day_id, s.order.register_id, s.order.menu_version_id) })),
}));
