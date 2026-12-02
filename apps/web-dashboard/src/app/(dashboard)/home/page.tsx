import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import OwnerDashboard from '@/components/dashboard/homes/OwnerDashboard';
import ManagerDashboard from '@/components/dashboard/homes/ManagerDashboard';
import AccountantDashboard from '@/components/dashboard/homes/AccountantDashboard';
import BrandHQDashboard from '@/components/dashboard/homes/BrandHQDashboard';
import AuditorDashboard from '@/components/dashboard/homes/AuditorDashboard';
import StoreKeeperDashboard from '@/components/dashboard/homes/StoreKeeperDashboard';

export const metadata: Metadata = { title: 'Dashboard — Dine-OS' };

export default function HomePage() {
  const requestHeaders = headers();
  const token = requestHeaders.get('cookie')
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('access_token='))
    ?.slice('access_token='.length);

  if (!token) redirect('/login');

  let roleKeys: string[] = [];
  try {
    const parsed = JSON.parse(requestHeaders.get('x-role-keys') ?? '[]');
    if (Array.isArray(parsed)) roleKeys = parsed.filter((role) => typeof role === 'string');
  } catch {
    redirect('/login');
  }

  if (roleKeys.includes('owner') || roleKeys.includes('admin')) {
    return <OwnerDashboard token={token} />;
  }
  if (roleKeys.includes('brand_hq') || roleKeys.includes('brand_manager')) {
    return <BrandHQDashboard token={token} />;
  }
  if (roleKeys.includes('outlet_manager') || roleKeys.includes('manager')) {
    return <ManagerDashboard token={token} />;
  }
  if (roleKeys.includes('accountant')) {
    return <AccountantDashboard token={token} />;
  }
  if (roleKeys.includes('auditor')) {
    return <AuditorDashboard token={token} />;
  }
  if (roleKeys.includes('store_keeper') || roleKeys.includes('inventory')) {
    return <StoreKeeperDashboard token={token} />;
  }

  redirect('/login');
}
