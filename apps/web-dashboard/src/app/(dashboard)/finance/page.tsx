'use client';
/**
 * D-009 — Finance Root Dashboard
 */
import React from 'react';
import Link from 'next/link';
import { TrendingUp, FileText, Percent, Wallet, Receipt, Landmark } from 'lucide-react';

const cards = [
  { label: 'Ledger', href: '/finance/ledger', icon: FileText, desc: 'Vendor & customer balances' },
  { label: 'Tax', href: '/finance/tax', icon: Percent, desc: 'FBR reports & tax config' },
  { label: 'Expenses', href: '/finance/expenses', icon: Wallet, desc: 'Track operating costs' },
  { label: 'Refunds', href: '/finance/refunds', icon: Receipt, desc: 'Refund log & analysis' },
  { label: 'Salary', href: '/finance/salary', icon: Landmark, desc: 'Payroll & disbursements' },
];

export default function FinancePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-text)' }}>Finance</h1>
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Financial overview and tools.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(c => (
          <Link key={c.label} href={c.href} className="card card-body block transition hover:opacity-90">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-brand" style={{ backgroundColor: 'var(--color-surface-muted)' }}>
                <c.icon className="h-5 w-5" style={{ color: 'var(--color-primary)' }} />
              </div>
              <div>
                <h3 className="font-semibold" style={{ color: 'var(--color-text)' }}>{c.label}</h3>
                <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{c.desc}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
