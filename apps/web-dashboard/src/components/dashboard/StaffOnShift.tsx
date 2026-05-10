import { Users } from 'lucide-react';

export default function StaffOnShift({ data }: { data: { staff: any[] } | null }) {
  const staff = data?.staff ?? [];
  return (
    <div className="card">
      <div className="card-header">
        <span className="font-semibold text-slate-100">Staff Currently On Shift</span>
        <Users className="h-4 w-4 text-slate-400" />
      </div>
      <div className="card-body">
        {staff.length === 0 ? (
          <p className="text-center text-sm text-slate-500">No active shifts</p>
        ) : (
          <div className="space-y-3">
            {staff.map(s => (
              <div key={s.id} className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-200">{s.full_name}</p>
                  <p className="text-xs text-slate-500">{s.role_key} · {s.outlet_name}</p>
                </div>
                <span className="text-xs text-slate-400">
                  since {new Date(s.started_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
