import { clsx } from 'clsx';
import { Wifi, WifiOff, RefreshCw } from 'lucide-react';

interface BranchStatus {
  id: string;
  name: string;
  is_online: boolean;
  last_heartbeat: number;
  active_orders: number;
}

export default function BranchStatusPanel({ data }: { data: { outlets: BranchStatus[] } | null }) {
  const outlets = data?.outlets ?? [];
  const onlineCount = outlets.filter(o => o.is_online).length;

  return (
    <div className="card h-full">
      <div className="card-header">
        <span className="font-semibold text-slate-100">Branch Status</span>
        <span className="badge badge-green">{onlineCount}/{outlets.length} Online</span>
      </div>
      <div className="card-body space-y-3">
        {outlets.length === 0 ? (
          <p className="text-center text-sm text-slate-500">No branches configured</p>
        ) : (
          outlets.map(outlet => {
            const minutesSince = Math.floor((Date.now() - outlet.last_heartbeat) / 60000);
            return (
              <div
                key={outlet.id}
                className="flex items-center justify-between rounded-brand border border-slate-700/40 bg-slate-800/40 p-3"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={clsx(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
                      outlet.is_online ? 'bg-emerald-900/40 text-emerald-400' : 'bg-red-900/40 text-red-400'
                    )}
                  >
                    {outlet.is_online ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-slate-200">{outlet.name}</p>
                    <p className="text-xs text-slate-500">
                      {outlet.is_online
                        ? `${outlet.active_orders} active orders`
                        : `Offline ${minutesSince}m ago`}
                    </p>
                  </div>
                </div>
                <button className="btn btn-ghost btn-icon btn-sm" title="Force probe">
                  <RefreshCw className="h-3 w-3" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
