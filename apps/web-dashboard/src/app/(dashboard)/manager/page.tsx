import type { Metadata } from 'next';
import { headers } from 'next/headers';
import KpiStrip from '@/components/dashboard/KpiStrip';
import ActiveOrdersPipeline from '@/components/manager/ActiveOrdersPipeline';
import VoidApprovalQueue from '@/components/manager/VoidApprovalQueue';
import CashDrawerStatus from '@/components/manager/CashDrawerStatus';
import KitchenPerformance from '@/components/manager/KitchenPerformance';
import SlaBreaches from '@/components/manager/SlaBreaches';

export const metadata: Metadata = { title: 'Manager Dashboard' };

export default async function ManagerDashboardPage() {
  const hdrs = headers();
  const outletScope = hdrs.get('x-outlet-scope') ?? '';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Manager Dashboard</h1>
        <p className="mt-1 text-sm text-slate-400">Outlet-scoped view • {outletScope || 'All outlets'}</p>
      </div>

      <KpiStrip data={null} />

      <div className="grid grid-cols-12 gap-6">
        {/* Full-width active orders pipeline */}
        <div className="col-span-12">
          <ActiveOrdersPipeline />
        </div>

        {/* Void approval queue */}
        <div className="col-span-12 lg:col-span-6">
          <VoidApprovalQueue />
        </div>

        {/* Cash drawer status */}
        <div className="col-span-12 lg:col-span-6">
          <CashDrawerStatus />
        </div>

        {/* Kitchen performance */}
        <div className="col-span-12 lg:col-span-6">
          <KitchenPerformance />
        </div>

        {/* SLA breaches */}
        <div className="col-span-12 lg:col-span-6">
          <SlaBreaches />
        </div>
      </div>
    </div>
  );
}
