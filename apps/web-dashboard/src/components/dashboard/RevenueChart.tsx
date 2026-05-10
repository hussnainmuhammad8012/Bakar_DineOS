'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend,
} from 'recharts';

const RANGES = [
  { label: '7 days', value: 7 },
  { label: '30 days', value: 30 },
  { label: '90 days', value: 90 },
] as const;

export default function RevenueChart() {
  const [range, setRange] = useState<7 | 30 | 90>(30);

  const { data, isLoading } = useQuery({
    queryKey: ['reports', 'revenue-trend', range],
    queryFn: () => apiClient.get<{ rows: { date: string; revenue: number; orders: number }[] }>(
      `/reports/revenue-trend?days=${range}`
    ),
  });

  return (
    <div className="card h-full">
      <div className="card-header">
        <span className="font-semibold text-slate-100">Revenue Trend</span>
        <div className="flex gap-1">
          {RANGES.map(r => (
            <button
              key={r.value}
              onClick={() => setRange(r.value as 7 | 30 | 90)}
              className={`btn btn-sm ${range === r.value ? 'btn-primary' : 'btn-ghost'}`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
      <div className="card-body">
        {isLoading ? (
          <div className="h-60 skeleton rounded" />
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={data?.rows ?? []} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                tickFormatter={(v: string) => v.slice(5)}
              />
              <YAxis
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`}
              />
              <Tooltip
                contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8 }}
                labelStyle={{ color: '#f1f5f9' }}
                formatter={(v: any) => [`PKR ${Number(v).toLocaleString()}`, '']}
              />
              <Line
                type="monotone"
                dataKey="revenue"
                name="Revenue (PKR)"
                stroke="#f59e0b"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, fill: '#f59e0b' }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
