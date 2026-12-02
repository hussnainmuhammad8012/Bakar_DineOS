'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Eye, RotateCcw, Printer } from 'lucide-react';
import { clsx } from 'clsx';
import OrderDetailsModal from '@/components/orders/OrderDetailsModal';

const STATUS_OPTIONS = ['all', 'open', 'paid', 'voided', 'hold'];
const STATUS_BADGE: Record<string, string> = {
  open: 'badge-blue',
  paid: 'badge-green',
  voided: 'badge-red',
  hold: 'badge-yellow',
};

interface OrderListResponse {
  data: any[];
  limit: number;
}

export default function OrdersPage() {
  const [status, setStatus] = useState('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['orders', status],
    queryFn: () =>
      apiClient.get<OrderListResponse>(
        `/orders?${status === 'all' ? '' : `status=${status}&`}limit=50`,
      ),
    refetchInterval: 15_000,
  });

  const orders = data?.data ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Orders</h1>
          <p className="mt-1 text-xs text-slate-500">
            Recent orders across your permitted outlets
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-brand border border-slate-700/60 bg-slate-800/40 p-1">
          {STATUS_OPTIONS.map((value) => (
            <button
              key={value}
              onClick={() => setStatus(value)}
              className={clsx(
                'btn btn-sm capitalize',
                status === value ? 'btn-primary' : 'btn-ghost',
              )}
            >
              {value}
            </button>
          ))}
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[850px]">
            <thead>
              <tr>
                <th>Bill #</th>
                <th>Date &amp; Time</th>
                <th>Type</th>
                <th>Table</th>
                <th>Cashier</th>
                <th className="text-right">Total (PKR)</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    Loading orders…
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-red-400">
                    Could not load orders. {(error as Error)?.message ?? ''}
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    No orders found for this status.
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id}>
                    <td className="font-mono text-xs">
                      {order.bill_number ?? order.id.slice(-6)}
                    </td>
                    <td className="text-xs text-slate-400">
                      {new Date(order.created_at).toLocaleString()}
                    </td>
                    <td>
                      <span className="badge badge-gray capitalize">
                        {order.order_type}
                      </span>
                    </td>
                    <td>{order.table_name ?? '—'}</td>
                    <td>{order.cashier_name ?? '—'}</td>
                    <td className="text-right font-semibold tabular-nums">
                      {Number(order.total_pkr ?? 0).toLocaleString('en-PK')}
                    </td>
                    <td>
                      <span
                        className={clsx(
                          'badge',
                          STATUS_BADGE[order.status] ?? 'badge-gray',
                        )}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td>
                      <div className="flex gap-1">
                        <button
                          className="btn btn-ghost btn-icon btn-sm"
                          title="View order details"
                          onClick={() => setSelectedOrderId(order.id)}
                        >
                          <Eye className="h-3 w-3" />
                        </button>
                        <button
                          className="btn btn-ghost btn-icon btn-sm"
                          title="Open receipt and reprint options"
                          onClick={() => setSelectedOrderId(order.id)}
                        >
                          <Printer className="h-3 w-3" />
                        </button>
                        {order.status === 'paid' && (
                          <button
                            className="btn btn-ghost btn-icon btn-sm text-red-400"
                            title="Void requires the approval workflow; UI integration pending"
                            disabled
                          >
                            <RotateCcw className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      <OrderDetailsModal
        key={selectedOrderId ?? 'closed'}
        orderId={selectedOrderId}
        onClose={() => setSelectedOrderId(null)}
      />
    </div>
  );
}
