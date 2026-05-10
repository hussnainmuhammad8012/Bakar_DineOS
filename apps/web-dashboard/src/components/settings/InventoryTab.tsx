'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import {
  Package, AlertTriangle, Plus, ArrowDown, ArrowUp, RefreshCcw,
  ChevronDown, Loader2, TrendingDown, Boxes, ClipboardList,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { useForm } from 'react-hook-form';

type Tab = 'items' | 'movements' | 'purchase_orders';

const TABS: { key: Tab; label: string; icon: React.ComponentType<any> }[] = [
  { key: 'items', label: 'Stock Items', icon: Boxes },
  { key: 'movements', label: 'Movements', icon: TrendingDown },
  { key: 'purchase_orders', label: 'Purchase Orders', icon: ClipboardList },
];

const STOCK_STATUS = (current: number, reorder: number, critical: number) => {
  if (current <= critical) return { label: 'Critical', cls: 'text-red-400 bg-red-400/10' };
  if (current <= reorder)  return { label: 'Low',      cls: 'text-amber-400 bg-amber-400/10' };
  return { label: 'OK', cls: 'text-emerald-400 bg-emerald-400/10' };
};

// ── Receive Stock Modal ──────────────────────────────────────────────────────
function ReceiveStockModal({
  item,
  onClose,
}: {
  item: any;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const { register, handleSubmit, formState: { errors } } = useForm<{
    qty: number; unit_cost: number; notes: string;
  }>({ defaultValues: { qty: 1, unit_cost: 0, notes: '' } });

  const receive = useMutation({
    mutationFn: (d: any) =>
      apiClient.post(`/inventory/items/${item.id}/receive`, d),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inventory-items'] });
      qc.invalidateQueries({ queryKey: ['inventory-movements'] });
      onClose();
    },
  });

  return (
    <Modal isOpen onClose={onClose} title={`Receive Stock — ${item.display_name}`}>
      <form onSubmit={handleSubmit((d) => receive.mutate(d))} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">
              Quantity ({item.stocking_unit})
            </label>
            <input
              type="number"
              step="0.001"
              min="0.001"
              {...register('qty', { valueAsNumber: true, min: 0.001 })}
              className="input w-full"
            />
            {errors.qty && <p className="mt-1 text-xs text-red-400">Required</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Unit Cost (PKR)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              {...register('unit_cost', { valueAsNumber: true })}
              className="input w-full"
            />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1">Notes (optional)</label>
          <input {...register('notes')} className="input w-full" placeholder="Supplier name, batch ref…" />
        </div>
        <div className="flex justify-end gap-3 pt-4 border-t border-slate-700/60">
          <button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={receive.isPending}>
            {receive.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Receive Stock'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ── Add Inventory Item Modal ─────────────────────────────────────────────────
function AddItemModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const { register, handleSubmit, formState: { errors } } = useForm<{
    sku: string; display_name: string; kind: string;
    base_unit: string; stocking_unit: string; reorder_level: number; critical_level: number;
  }>({ defaultValues: { kind: 'ingredient', base_unit: 'g', stocking_unit: 'kg', reorder_level: 1, critical_level: 0.5 } });

  const create = useMutation({
    mutationFn: (d: any) => apiClient.post('/inventory/items', d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['inventory-items'] }); onClose(); },
  });

  return (
    <Modal isOpen onClose={onClose} title="Add Inventory Item">
      <form onSubmit={handleSubmit((d) => create.mutate(d))} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Display Name</label>
            <input {...register('display_name', { required: true })} className="input w-full" placeholder="e.g., Chicken Breast" />
            {errors.display_name && <p className="mt-1 text-xs text-red-400">Required</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">SKU</label>
            <input {...register('sku', { required: true })} className="input w-full" placeholder="CHK-001" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Type</label>
            <select {...register('kind')} className="input w-full">
              <option value="ingredient">Ingredient</option>
              <option value="packaging">Packaging</option>
              <option value="beverage">Beverage</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Base Unit</label>
            <select {...register('base_unit')} className="input w-full">
              <option value="g">Gram (g)</option>
              <option value="ml">Milliliter (ml)</option>
              <option value="pcs">Pieces (pcs)</option>
              <option value="kg">Kilogram (kg)</option>
              <option value="l">Litre (l)</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Stocking Unit</label>
            <select {...register('stocking_unit')} className="input w-full">
              <option value="kg">Kilogram (kg)</option>
              <option value="g">Gram (g)</option>
              <option value="l">Litre (l)</option>
              <option value="ml">Milliliter (ml)</option>
              <option value="pcs">Pieces (pcs)</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Reorder Level</label>
            <input type="number" step="0.001" {...register('reorder_level', { valueAsNumber: true })} className="input w-full" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Critical Level</label>
            <input type="number" step="0.001" {...register('critical_level', { valueAsNumber: true })} className="input w-full" />
          </div>
        </div>
        <div className="flex justify-end gap-3 pt-4 border-t border-slate-700/60">
          <button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={create.isPending}>
            {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create Item'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ── Stock Items Table ────────────────────────────────────────────────────────
function StockItemsTab() {
  const [receiving, setReceiving] = useState<any>(null);
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState('');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['inventory-items'],
    queryFn: () => apiClient.get<{ data: any[] }>('/inventory/items'),
  });

  const items = (data?.data ?? []).filter(i =>
    i.display_name?.toLowerCase().includes(search.toLowerCase()) ||
    i.sku?.toLowerCase().includes(search.toLowerCase())
  );

  const lowCount = items.filter(i => Number(i.current_stock) <= Number(i.reorder_level)).length;

  return (
    <div className="space-y-4">
      {/* Alert bar */}
      {lowCount > 0 && (
        <div className="flex items-center gap-2 rounded-brand border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-amber-400">
          <AlertTriangle className="h-4 w-4 flex-shrink-0" />
          <span><strong>{lowCount}</strong> item{lowCount > 1 ? 's' : ''} at or below reorder level</span>
        </div>
      )}

      {/* Controls */}
      <div className="flex items-center gap-3">
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="input flex-1"
          placeholder="Search items…"
        />
        <button onClick={() => refetch()} className="btn btn-ghost btn-icon" title="Refresh">
          <RefreshCcw className="h-4 w-4" />
        </button>
        <button onClick={() => setAdding(true)} className="btn btn-primary flex items-center gap-2">
          <Plus className="h-4 w-4" /> Add Item
        </button>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-slate-500" /></div>
      ) : (
        <div className="rounded-brand border border-slate-700/60 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700/60 bg-slate-800/60">
                <th className="py-3 px-4 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Item</th>
                <th className="py-3 px-4 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">SKU</th>
                <th className="py-3 px-4 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Type</th>
                <th className="py-3 px-4 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">Stock</th>
                <th className="py-3 px-4 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">Reorder</th>
                <th className="py-3 px-4 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">Status</th>
                <th className="py-3 px-4 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">Avg Cost</th>
                <th className="py-3 px-4 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/40">
              {items.length === 0 ? (
                <tr><td colSpan={8} className="py-10 text-center text-slate-500">No inventory items found.</td></tr>
              ) : items.map((item) => {
                const status = STOCK_STATUS(
                  Number(item.current_stock ?? 0),
                  Number(item.reorder_level ?? 1),
                  Number(item.critical_level ?? 0.5)
                );
                return (
                  <tr key={item.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4 font-medium text-slate-200">{item.display_name}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-400">{item.sku}</td>
                    <td className="py-3 px-4 text-slate-400 capitalize">{item.kind}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-200">
                      {Number(item.current_stock ?? 0).toFixed(3)} {item.stocking_unit}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-400">
                      {Number(item.reorder_level ?? 0).toFixed(3)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${status.cls}`}>
                        {status.label}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right text-slate-400">
                      PKR {Number(item.wavg_cost_per_base_unit ?? 0).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => setReceiving(item)}
                        className="btn btn-ghost btn-sm flex items-center gap-1 text-emerald-400 hover:text-emerald-300"
                      >
                        <ArrowDown className="h-3 w-3" /> Receive
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {receiving && <ReceiveStockModal item={receiving} onClose={() => setReceiving(null)} />}
      {adding && <AddItemModal onClose={() => setAdding(false)} />}
    </div>
  );
}

// ── Movements Tab ─────────────────────────────────────────────────────────────
function MovementsTab() {
  const { data, isLoading } = useQuery({
    queryKey: ['inventory-movements'],
    queryFn: () => apiClient.get<{ data: any[] }>('/inventory/movements?limit=100'),
  });

  const movements = data?.data ?? [];

  return (
    <div className="rounded-brand border border-slate-700/60 overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-700/60 bg-slate-800/60">
            <th className="py-3 px-4 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Time</th>
            <th className="py-3 px-4 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Item</th>
            <th className="py-3 px-4 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Kind</th>
            <th className="py-3 px-4 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">Qty</th>
            <th className="py-3 px-4 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">Cost</th>
            <th className="py-3 px-4 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Source</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-700/40">
          {isLoading ? (
            <tr><td colSpan={6} className="py-10 text-center"><Loader2 className="h-5 w-5 animate-spin text-slate-500 mx-auto" /></td></tr>
          ) : movements.length === 0 ? (
            <tr><td colSpan={6} className="py-10 text-center text-slate-500">No movements recorded yet.</td></tr>
          ) : movements.map((m: any) => (
            <tr key={m.id} className="hover:bg-slate-800/40 transition-colors">
              <td className="py-3 px-4 text-slate-400 text-xs">{new Date(m.occurred_at).toLocaleString('en-PK')}</td>
              <td className="py-3 px-4 font-medium text-slate-200">{m.item_name ?? m.inventory_item_id}</td>
              <td className="py-3 px-4">
                <span className={`inline-flex items-center gap-1 text-xs font-semibold ${
                  m.direction === 'out' ? 'text-red-400' : 'text-emerald-400'
                }`}>
                  {m.direction === 'out' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
                  {m.kind}
                </span>
              </td>
              <td className="py-3 px-4 text-right font-mono">{Number(m.qty).toFixed(3)}</td>
              <td className="py-3 px-4 text-right text-slate-400">PKR {Number(m.cost_at_movement ?? 0).toFixed(2)}</td>
              <td className="py-3 px-4 text-slate-400 text-xs truncate max-w-[160px]">{m.reason ?? m.source_order_id ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Purchase Orders Tab ──────────────────────────────────────────────────────
function PurchaseOrdersTab() {
  const { data, isLoading } = useQuery({
    queryKey: ['purchase-orders'],
    queryFn: () => apiClient.get<{ data: any[] }>('/inventory/purchase-orders'),
  });

  const pos = data?.data ?? [];
  const STATUS_CLS: Record<string, string> = {
    draft: 'text-slate-400 bg-slate-400/10',
    sent: 'text-blue-400 bg-blue-400/10',
    received: 'text-emerald-400 bg-emerald-400/10',
    partial: 'text-amber-400 bg-amber-400/10',
    cancelled: 'text-red-400 bg-red-400/10',
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button className="btn btn-primary flex items-center gap-2">
          <Plus className="h-4 w-4" /> New Purchase Order
        </button>
      </div>
      <div className="rounded-brand border border-slate-700/60 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700/60 bg-slate-800/60">
              <th className="py-3 px-4 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">PO #</th>
              <th className="py-3 px-4 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Date</th>
              <th className="py-3 px-4 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Supplier</th>
              <th className="py-3 px-4 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">Total</th>
              <th className="py-3 px-4 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/40">
            {isLoading ? (
              <tr><td colSpan={5} className="py-10 text-center"><Loader2 className="h-5 w-5 animate-spin text-slate-500 mx-auto" /></td></tr>
            ) : pos.length === 0 ? (
              <tr><td colSpan={5} className="py-10 text-center text-slate-500">No purchase orders yet.</td></tr>
            ) : pos.map((po: any) => (
              <tr key={po.id} className="hover:bg-slate-800/40 transition-colors">
                <td className="py-3 px-4 font-mono text-slate-200">{po.po_number ?? po.id.slice(-8).toUpperCase()}</td>
                <td className="py-3 px-4 text-slate-400">{new Date(po.created_at).toLocaleDateString('en-PK')}</td>
                <td className="py-3 px-4 text-slate-200">{po.supplier_name ?? '—'}</td>
                <td className="py-3 px-4 text-right font-semibold text-slate-200">PKR {Number(po.total_amount ?? 0).toLocaleString()}</td>
                <td className="py-3 px-4 text-center">
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_CLS[po.status] ?? 'text-slate-400 bg-slate-400/10'}`}>
                    {po.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Main InventoryTab ────────────────────────────────────────────────────────
export default function InventoryTab() {
  const [tab, setTab] = useState<Tab>('items');

  return (
    <div className="space-y-4">
      {/* Sub-tab bar */}
      <div className="flex gap-1 rounded-brand border border-slate-700/60 bg-slate-800/40 p-1 w-fit">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              tab === key
                ? 'bg-slate-700 text-slate-100 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'items'           && <StockItemsTab />}
      {tab === 'movements'       && <MovementsTab />}
      {tab === 'purchase_orders' && <PurchaseOrdersTab />}
    </div>
  );
}
