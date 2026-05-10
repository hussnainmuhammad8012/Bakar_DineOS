import React from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import Sidebar from '@/components/layout/Sidebar';
import Header from '@/components/layout/Header';
import RealtimeProvider from '@/components/providers/RealtimeProvider';

export const metadata: Metadata = { title: 'Dashboard' };

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const hdrs = headers();
  const token = hdrs.get('cookie')?.split(';').find(c => c.trim().startsWith('access_token='))?.split('=')[1];
  const tenantId = hdrs.get('x-tenant-id') || '';

  if (!token) redirect('/login');

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
      <RealtimeProvider tenantId={tenantId} token={token} />
    </div>
  );
}
