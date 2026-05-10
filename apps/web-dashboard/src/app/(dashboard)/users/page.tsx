'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Plus, Search, Key, Lock, Unlock } from 'lucide-react';
import { useReactTable, getCoreRowModel, flexRender, type ColumnDef } from '@tanstack/react-table';
import { clsx } from 'clsx';
import StaffModal from '@/components/manager/StaffModal';

interface User {
  id: string;
  full_name: string;
  display_name: string;
  phone: string;
  role_keys: string[];
  outlet_name: string;
  is_active: boolean;
  is_blocked: boolean;
  on_shift: boolean;
}

export default function UsersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['users', search, roleFilter],
    queryFn: () => apiClient.get<{ users: User[] }>(
      `/users?search=${encodeURIComponent(search)}&role=${roleFilter}`
    ),
  });

  const block = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiClient.post(`/users/${id}/block`, { reason }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });

  const resetPin = useMutation({
    mutationFn: (id: string) => apiClient.post(`/users/${id}/reset-pin`, {}),
  });

  const columns = useMemo<ColumnDef<User>[]>(() => [
    { 
      accessorKey: 'full_name', 
      header: 'Name',
      cell: info => (
        <div className="py-1">
          <p className="font-semibold text-slate-100">{info.getValue() as string}</p>
          <p className="text-xs text-slate-500">{info.row.original.phone}</p>
        </div>
      )
    },
    { 
      accessorKey: 'role_keys', 
      header: 'Role',
      cell: info => (
        <div className="flex flex-wrap gap-1.5">
          {(info.getValue() as string[]).map(r => (
            <span key={r} className="badge badge-blue px-2.5 py-0.5 capitalize">{r}</span>
          ))}
        </div>
      )
    },
    { 
      accessorKey: 'outlet_name', 
      header: 'Outlet',
      cell: info => <span className="text-slate-400">{info.getValue() as string || '—'}</span>
    },
    { 
      accessorKey: 'on_shift', 
      header: 'Status',
      cell: info => (
        <span className={clsx('badge', info.getValue() ? 'badge-green' : 'badge-gray')}>
          {info.getValue() ? 'On Shift' : 'Off'}
        </span>
      )
    },
    { 
      accessorKey: 'is_blocked', 
      header: 'Access',
      cell: info => info.getValue()
        ? <span className="badge badge-red">Blocked</span>
        : <span className="badge badge-green">Active</span>
    },
    {
      id: 'actions', 
      header: '',
      cell: ({ row }) => (
        <div className="flex justify-end gap-2">
          <button
            onClick={() => resetPin.mutate(row.original.id)}
            className="btn btn-ghost btn-icon btn-sm"
            title="Reset PIN"
          >
            <Key className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => block.mutate({ id: row.original.id, reason: 'Manager action' })}
            className="btn btn-ghost btn-icon btn-sm"
            title={row.original.is_blocked ? 'Unblock' : 'Block'}
          >
            {row.original.is_blocked
              ? <Unlock className="h-3.5 w-3.5 text-emerald-400" />
              : <Lock className="h-3.5 w-3.5 text-red-400" />}
          </button>
        </div>
      )
    },
  ], [block, resetPin]);

  const tableData = useMemo(() => data?.users ?? [], [data?.users]);

  const table = useReactTable({
    data: tableData,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Staff Management</h1>
          <p className="text-sm text-slate-500">Manage your team, assigned roles, and access across outlets.</p>
        </div>
        <button 
          onClick={() => setIsStaffModalOpen(true)}
          className="btn btn-primary shadow-lg shadow-brand-500/20"
        >
          <Plus className="h-4 w-4" /> Add Staff Member
        </button>
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-white/5 bg-slate-900/40 p-4">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input
            className="input pl-10"
            placeholder="Search by name, phone, or email..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-widest text-slate-500">Filter By Role</span>
          <select
            className="input w-40"
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value)}
          >
            <option value="">All Roles</option>
            {['owner', 'manager', 'cashier', 'waiter', 'kitchen'].map(r => (
              <option key={r} value={r} className="capitalize">{r}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              {table.getHeaderGroups().map(hg => (
                <tr key={hg.id}>
                  {hg.headers.map(h => (
                    <th key={h.id} className="whitespace-nowrap">
                      {flexRender(h.column.columnDef.header, h.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={columns.length} className="py-24 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
                      <p className="text-sm text-slate-500">Loading your team members...</p>
                    </div>
                  </td>
                </tr>
              ) : tableData.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="py-24 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-800/40 text-slate-600">
                        <Search className="h-6 w-6" />
                      </div>
                      <p className="text-sm text-slate-500">No staff members found matching your filters.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map(row => (
                  <tr key={row.id} className="group transition-colors hover:bg-white/[0.02]">
                    {row.getVisibleCells().map(cell => (
                      <td key={cell.id} className="py-3">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <StaffModal 
        isOpen={isStaffModalOpen} 
        onClose={() => setIsStaffModalOpen(false)} 
      />
    </div>
  );
}
