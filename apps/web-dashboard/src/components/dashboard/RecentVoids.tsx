'use client';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import Link from 'next/link';

export default function RecentVoids() {
  const { data } = useQuery({
    queryKey: ['voids', 'recent'],
    queryFn: () => apiClient.get<{ voids: any[] }>('/orders/voids?hours=24&limit=10'),
  });
  const voids = data?.voids ?? [];
  return (
    <div className="card">
      <div className="card-header">
        <span className="font-semibold text-slate-100">Recent Voids (24h)</span>
        <Link href="/orders?filter=voided" className="text-xs text-brand-400 hover:text-brand-300">View all</Link>
      </div>
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead><tr><th>Order</th><th>Cashier</th><th>Amount</th><th>Reason</th></tr></thead>
          <tbody>
            {voids.length === 0 ? (
              <tr><td colSpan={4} className="py-6 text-center text-slate-500">No voids in last 24 hours</td></tr>
            ) : voids.map(v => (
              <tr key={v.id}>
                <td className="font-mono text-xs">{v.bill_number ?? v.id.slice(-6)}</td>
                <td>{v.cashier_name}</td>
                <td className="tabular-nums">PKR {v.amount?.toLocaleString()}</td>
                <td className="max-w-xs truncate text-slate-400">{v.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
