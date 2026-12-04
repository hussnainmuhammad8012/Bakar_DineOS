'use client';

import { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowDownRight, ArrowUpRight, ClipboardList, Store, Wallet } from 'lucide-react';

interface Kpis {
  revenue_today: number;
  revenue_yesterday: number;
  revenue_last_week: number;
  orders_today: number;
  aov: number;
}

interface OutletStatus {
  id: string;
  name: string;
  is_online: boolean;
  active_orders?: number;
  last_heartbeat: number;
}

interface Order {
  id: string;
  order_number?: string;
  bill_number?: string;
  order_type: string;
  status: string;
  total_pkr: number;
  created_at: string;
  cashier_name?: string;
}

function money(value: number) {
  return `PKR ${Math.round(value || 0).toLocaleString('en-PK')}`;
}

export default function OwnerDashboard({ roleLabel = 'Business overview' }: { roleLabel?: string }) {
  const [kpis, setKpis] = useState<Kpis | null>(null);
  const [outlets, setOutlets] = useState<OutletStatus[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isInventoryWorkspace = roleLabel === 'Inventory workspace';
  const canViewOrders = !isInventoryWorkspace && roleLabel !== 'Brand management';
  const canViewFinancials = !isInventoryWorkspace;

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      setLoading(true);
      setError('');

      try {
        const outletResponse = await fetch('/api/outlets/status', {
          credentials: 'same-origin',
          signal: controller.signal,
          cache: 'no-store',
        });
        if (outletResponse.status === 401) {
          throw new Error('Your session has expired. Sign in again to continue.');
        }
        if (!outletResponse.ok) throw new Error('Branch status could not be loaded.');
        const outletData = await outletResponse.json();
        setOutlets(outletData.outlets ?? []);

        if (canViewFinancials) {
          const response = await fetch('/api/dashboard/kpis', {
            credentials: 'same-origin',
            signal: controller.signal,
            cache: 'no-store',
          });
          if (response.status === 401) {
            throw new Error('Your session has expired. Sign in again to continue.');
          }
          if (!response.ok) throw new Error('Business metrics could not be loaded.');
          setKpis(await response.json());
        } else {
          setKpis(null);
        }

        if (canViewOrders) {
          const response = await fetch('/api/orders?limit=8', {
            credentials: 'same-origin',
            signal: controller.signal,
            cache: 'no-store',
          });
          if (response.status === 401) {
            throw new Error('Your session has expired. Sign in again to continue.');
          }
          if (!response.ok) throw new Error('Recent orders could not be loaded.');
          const orderData = await response.json();
          setOrders(orderData.data ?? []);
        } else {
          setOrders([]);
        }
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(loadError instanceof Error ? loadError.message : 'Dashboard data could not be loaded.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadDashboard();
    return () => controller.abort();
  }, [canViewFinancials, canViewOrders]);

  const onlineCount = useMemo(() => outlets.filter((outlet) => outlet.is_online).length, [outlets]);
  const revenueDelta = kpis && kpis.revenue_yesterday > 0
    ? ((kpis.revenue_today - kpis.revenue_yesterday) / kpis.revenue_yesterday) * 100
    : null;

  return (
    <div className="space-y-7">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-400">{roleLabel}</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">Restaurant overview</h1>
          <p className="mt-1 text-sm text-slate-400">
            {isInventoryWorkspace
              ? 'Branch connectivity and operational visibility for inventory work.'
              : 'A live snapshot of sales activity, recent orders and branch connectivity.'}
          </p>
        </div>
        <p className="text-xs text-slate-500">Pakistan Standard Time · PKR</p>
      </section>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {isInventoryWorkspace ? (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <MetricCard
            label="Branches online"
            value={loading ? 'Loading…' : String(onlineCount)}
            detail="Branches reporting a recent heartbeat"
            icon={<Store className="h-5 w-5" />}
          />
          <MetricCard
            label="Branches monitored"
            value={loading ? 'Loading…' : String(outlets.length)}
            detail="Within your permitted outlet scope"
            icon={<Activity className="h-5 w-5" />}
          />
          <MetricCard
            label="Stock operations"
            value="Inventory"
            detail="Use the inventory workspace to receive and adjust stock"
            icon={<ClipboardList className="h-5 w-5" />}
          />
        </section>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Today's revenue"
            value={loading ? 'Loading…' : kpis ? money(kpis.revenue_today) : 'Unavailable'}
            detail={!kpis ? 'Revenue data is not available' : revenueDelta === null ? 'Compared with yesterday' : `${Math.abs(revenueDelta).toFixed(1)}% vs yesterday`}
            icon={<Wallet className="h-5 w-5" />}
            trend={revenueDelta === null ? null : revenueDelta >= 0 ? 'up' : 'down'}
          />
          <MetricCard
            label="Orders today"
            value={loading ? 'Loading…' : kpis ? kpis.orders_today.toLocaleString('en-PK') : 'Unavailable'}
            detail={kpis ? 'Orders recorded today' : 'Order data is not available'}
            icon={<ClipboardList className="h-5 w-5" />}
          />
          <MetricCard
            label="Average order value"
            value={loading ? 'Loading…' : kpis ? money(kpis.aov) : 'Unavailable'}
            detail={kpis ? "Today's revenue divided by paid orders" : 'Average order value is not available'}
            icon={<Activity className="h-5 w-5" />}
          />
          <MetricCard
            label="Branches online"
            value={loading ? 'Loading…' : `${onlineCount} / ${outlets.length}`}
            detail="Heartbeat received in the last 5 minutes"
            icon={<Store className="h-5 w-5" />}
          />
        </section>
      )}

      <section className={`grid gap-6 ${canViewOrders ? 'xl:grid-cols-[1.1fr_1.9fr]' : 'xl:grid-cols-1'}`}>
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-700/50 px-5 py-4">
            <div>
              <h2 className="font-semibold text-slate-100">Branch status</h2>
              <p className="mt-1 text-xs text-slate-500">Connectivity and permitted outlet activity</p>
            </div>
            <span className="rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-300">
              {outlets.length} branches
            </span>
          </div>
          <div className="divide-y divide-slate-800/80">
            {loading ? (
              <p className="px-5 py-8 text-sm text-slate-500">Loading branches…</p>
            ) : outlets.length === 0 ? (
              <p className="px-5 py-8 text-sm text-slate-500">No branch status is available yet.</p>
            ) : outlets.map((outlet) => (
              <div key={outlet.id} className="flex items-center justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-200">{outlet.name}</p>
                  {canViewOrders && <p className="mt-1 text-xs text-slate-500">{outlet.active_orders} active orders</p>}
                </div>
                <span className={`inline-flex shrink-0 items-center gap-2 rounded-full px-2.5 py-1 text-xs ${outlet.is_online ? 'bg-emerald-500/10 text-emerald-400' : 'bg-slate-700/50 text-slate-400'}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${outlet.is_online ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                  {outlet.is_online ? 'Online' : 'Offline'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {canViewOrders && (
          <div className="card overflow-hidden">
            <div className="border-b border-slate-700/50 px-5 py-4">
              <h2 className="font-semibold text-slate-100">Recent orders</h2>
              <p className="mt-1 text-xs text-slate-500">Latest orders across your permitted outlets</p>
            </div>
            <div className="overflow-x-auto">
              <table className="data-table min-w-[620px]">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Time</th>
                    <th>Type</th>
                    <th className="text-right">Total</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={5} className="py-8 text-center text-slate-500">Loading orders…</td></tr>
                  ) : orders.length === 0 ? (
                    <tr><td colSpan={5} className="py-8 text-center text-slate-500">No orders found.</td></tr>
                  ) : orders.map((order) => (
                    <tr key={order.id}>
                      <td className="font-mono text-xs text-slate-300">
                        {order.bill_number ?? order.order_number ?? order.id.slice(-8)}
                      </td>
                      <td className="text-xs text-slate-400">{new Date(order.created_at).toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' })}</td>
                      <td className="text-xs capitalize text-slate-400">{(order.order_type ?? '').replaceAll('_', ' ')}</td>
                      <td className="text-right text-xs font-medium tabular-nums text-slate-200">{money(order.total_pkr)}</td>
                      <td><span className="badge badge-gray capitalize">{order.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function MetricCard({
  label,
  value,
  detail,
  icon,
  trend,
}: {
  label: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
  trend?: 'up' | 'down' | null;
}) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
        <span className="rounded-lg bg-brand-500/10 p-2 text-brand-400">{icon}</span>
      </div>
      <p className="mt-4 text-2xl font-bold tracking-tight text-white">{value}</p>
      <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
        {trend === 'up' && <ArrowUpRight className="h-3.5 w-3.5 text-emerald-400" />}
        {trend === 'down' && <ArrowDownRight className="h-3.5 w-3.5 text-red-400" />}
        {detail}
      </p>
    </div>
  );
}
