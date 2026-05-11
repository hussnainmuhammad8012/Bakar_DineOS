'use client';
/**
 * D-015 — Expense Tracking
 */
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Plus, Wallet, Trash2, Tag } from 'lucide-react';

interface Expense {
  id: string;
  description: string;
  amount_pkr: number;
  category_name: string | null;
  occurred_at: string;
  receipt_url: string | null;
}

interface ExpenseCategory {
  id: string;
  name: string;
}

export default function ExpensesPage() {
  const qc = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const [form, setForm] = useState({ description: '', amount_pkr: 0, category_id: '', outlet_id: '', business_day_id: '' });

  const { data, isLoading } = useQuery({
    queryKey: ['expenses'],
    queryFn: () => apiClient.get<{ data: Expense[] }>('/expenses'),
  });

  const { data: catData } = useQuery({
    queryKey: ['expenses', 'categories'],
    queryFn: () => apiClient.get<{ data: ExpenseCategory[] }>('/expenses/categories'),
  });

  const create = useMutation({
    mutationFn: (body: any) => apiClient.post('/expenses', body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['expenses'] }); setIsAdding(false); setForm({ description: '', amount_pkr: 0, category_id: '', outlet_id: '', business_day_id: '' }); },
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/expenses/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['expenses'] }),
  });

  const expenses = data?.data ?? [];
  const categories = catData?.data ?? [];
  const total = expenses.reduce((acc, e) => acc + Number(e.amount_pkr), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-text)' }}>Expenses</h1>
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Track operating costs and outflows.</p>
        </div>
        <button onClick={() => setIsAdding(true)} className="btn btn-primary"><Plus className="h-4 w-4" /> Record Expense</button>
      </div>

      <div className="card card-body">
        <div className="flex items-center gap-3">
          <Wallet className="h-6 w-6" style={{ color: 'var(--color-danger)' }} />
          <div>
            <p className="text-xs font-medium uppercase tracking-widest" style={{ color: 'var(--color-text-muted)' }}>Total Recorded</p>
            <p className="text-2xl font-bold" style={{ color: 'var(--color-text)' }}>PKR {total.toLocaleString()}</p>
          </div>
        </div>
      </div>

      {isAdding && (
        <div className="card card-body space-y-4">
          <h3 className="font-semibold" style={{ color: 'var(--color-text)' }}>New Expense</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <input className="input" placeholder="Description" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
            <input className="input" type="number" placeholder="Amount (PKR)" value={form.amount_pkr || ''} onChange={e => setForm({ ...form, amount_pkr: Number(e.target.value) })} />
            <select className="input" value={form.category_id} onChange={e => setForm({ ...form, category_id: e.target.value })}>
              <option value="">Select Category</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <input className="input" placeholder="Outlet ID" value={form.outlet_id} onChange={e => setForm({ ...form, outlet_id: e.target.value })} />
            <input className="input" placeholder="Business Day ID" value={form.business_day_id} onChange={e => setForm({ ...form, business_day_id: e.target.value })} />
          </div>
          <div className="flex gap-2">
            <button onClick={() => create.mutate(form)} className="btn btn-primary">Save</button>
            <button onClick={() => setIsAdding(false)} className="btn btn-ghost">Cancel</button>
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Category</th>
                <th className="text-right">Amount</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={5} className="py-12 text-center" style={{ color: 'var(--color-text-muted)' }}>Loading...</td></tr>
              ) : expenses.length === 0 ? (
                <tr><td colSpan={5} className="py-12 text-center" style={{ color: 'var(--color-text-muted)' }}>No expenses recorded.</td></tr>
              ) : (
                expenses.map(e => (
                  <tr key={e.id}>
                    <td className="text-xs">{new Date(e.occurred_at).toLocaleDateString()}</td>
                    <td className="font-medium" style={{ color: 'var(--color-text)' }}>{e.description}</td>
                    <td>
                      {e.category_name ? (
                        <span className="badge badge-blue flex items-center gap-1 text-[10px]"><Tag className="h-3 w-3" /> {e.category_name}</span>
                      ) : (
                        <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>—</span>
                      )}
                    </td>
                    <td className="text-right font-semibold" style={{ color: 'var(--color-danger)' }}>PKR {Number(e.amount_pkr).toLocaleString()}</td>
                    <td className="text-right">
                      <button onClick={() => remove.mutate(e.id)} className="btn btn-ghost btn-icon btn-sm"><Trash2 className="h-3.5 w-3.5 text-red-400" /></button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
