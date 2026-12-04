import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import OwnerDashboard from '@/components/dashboard/homes/OwnerDashboard';

export const metadata: Metadata = { title: 'Dashboard — DineOS' };

export default function HomePage() {
  const requestHeaders = headers();
  const cookieHeader = requestHeaders.get('cookie') ?? '';
  const hasAccessCookie = cookieHeader.split(';').some((part) =>
    part.trim().startsWith('access_token='),
  );

  if (!hasAccessCookie) redirect('/login');

  // These role claims are injected only after middleware has verified the
  // dashboard-context JWT. Do not decode an unverified cookie in this page.
  let roleKeys: string[] = [];
  try {
    const parsed = JSON.parse(requestHeaders.get('x-role-keys') ?? '[]');
    if (Array.isArray(parsed)) {
      roleKeys = parsed.filter((role): role is string => typeof role === 'string');
    }
  } catch {
    redirect('/login');
  }

  const roleLabels: Array<[string[], string]> = [
    [['owner', 'admin'], 'Owner workspace'],
    [['brand_hq', 'brand_manager'], 'Brand management'],
    [['outlet_manager', 'manager'], 'Outlet management'],
    [['accountant'], 'Finance workspace'],
    [['auditor'], 'Audit workspace'],
    [['store_keeper', 'inventory'], 'Inventory workspace'],
  ];

  const roleLabel = roleLabels.find(([roles]) =>
    roles.some((role) => roleKeys.includes(role)),
  )?.[1];

  if (!roleLabel) redirect('/login');

  return <OwnerDashboard roleLabel={roleLabel} />;
}
