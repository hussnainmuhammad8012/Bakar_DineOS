import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import OwnerDashboard from '@/components/dashboard/homes/OwnerDashboard';
import ManagerDashboard from '@/components/dashboard/homes/ManagerDashboard';
import AccountantDashboard from '@/components/dashboard/homes/AccountantDashboard';
import BrandHQDashboard from '@/components/dashboard/homes/BrandHQDashboard';
import AuditorDashboard from '@/components/dashboard/homes/AuditorDashboard';
import StoreKeeperDashboard from '@/components/dashboard/homes/StoreKeeperDashboard';

export const metadata: Metadata = { title: 'Dashboard — Dine-OS' };

/** Decode JWT payload without verification (server already verified via middleware) */
function decodeJwtPayload(token: string): Record<string, any> | null {
  try {
    const base64 = token.split('.')[1];
    if (!base64) return null;
    const json = Buffer.from(base64, 'base64url').toString('utf-8');
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export default async function DashboardHomePage() {
  const cookieStore = cookies();
  const token = cookieStore.get('access_token')?.value;
  if (!token) redirect('/login');

  const payload = decodeJwtPayload(token);
  const roleKeys: string[] = payload?.role_keys ?? payload?.roles ?? [];

  // Role priority: owner > brand_hq > outlet_manager > accountant > fallback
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
  // Fallback
  return <OwnerDashboard token={token} />;
}
