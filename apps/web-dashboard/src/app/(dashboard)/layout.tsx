import React from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import Sidebar from '@/components/layout/Sidebar';
import Header from '@/components/layout/Header';

export const metadata: Metadata = { title: 'Dashboard' };

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const hdrs = headers();
  const cookieHeader = hdrs.get('cookie') ?? '';
  const hasAccessCookie = cookieHeader.split(';').some((part) =>
    part.trim().startsWith('access_token='),
  );

  if (!hasAccessCookie) redirect('/login');

  // Do not pass the HttpOnly access token into a client component. The current
  // Socket.io gateway uses bearer-token handshakes; dashboard realtime remains
  // disabled until a cookie-authenticated handshake can be implemented.
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
