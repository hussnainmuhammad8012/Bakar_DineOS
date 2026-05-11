'use client';
/**
 * D-006 — Floor Plan & Table Management
 */
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { LayoutGrid, Plus, Trash2, Users, Edit3 } from 'lucide-react';

interface Section {
  id: string;
  name: string;
  color_hex: string | null;
  outlet_id: string;
}

interface FloorTable {
  id: string;
  section_id: string;
  name: string;
  capacity: number;
  status: 'available' | 'occupied' | 'reserved' | 'cleaning' | 'blocked';
  pos_x: number | null;
  pos_y: number | null;
  shape: string;
  section_name: string;
}

const STATUS_COLORS: Record<string, string> = {
  available: 'var(--color-success)',
  occupied: 'var(--color-danger)',
  reserved: 'var(--color-warning)',
  cleaning: '#9CA3AF',
  blocked: '#6B7280',
};

export default function FloorPage() {
  const qc = useQueryClient();
  const [activeSection, setActiveSection] = useState<string>('all');
  const [isAddingSection, setIsAddingSection] = useState(false);
  const [newSectionName, setNewSectionName] = useState('');

  const { data: sectionsData } = useQuery({
    queryKey: ['floor', 'sections'],
    queryFn: () => apiClient.get<{ data: Section[] }>('/floor/sections'),
  });

  const { data: tablesData, isLoading } = useQuery({
    queryKey: ['floor', 'tables', activeSection],
    queryFn: () => apiClient.get<{ data: FloorTable[] }>(
      activeSection === 'all' ? '/floor/tables' : `/floor/tables?section_id=${activeSection}`
    ),
  });

  const createSection = useMutation({
    mutationFn: (name: string) => apiClient.post('/floor/sections', { name, outlet_id: 'all' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['floor', 'sections'] });
      setIsAddingSection(false);
      setNewSectionName('');
    },
  });

  const updateTableStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiClient.patch(`/floor/tables/${id}/status`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['floor', 'tables'] }),
  });

  const sections = sectionsData?.data ?? [];
  const tables = tablesData?.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-text)' }}>Floor Plan</h1>
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>Manage sections, tables, and seating status.</p>
        </div>
        <button onClick={() => setIsAddingSection(true)} className="btn btn-primary">
          <Plus className="h-4 w-4" /> Add Section
        </button>
      </div>

      {isAddingSection && (
        <div className="card card-body flex items-center gap-3">
          <input
            className="input flex-1"
            placeholder="Section name (e.g. Main Hall, Terrace)"
            value={newSectionName}
            onChange={e => setNewSectionName(e.target.value)}
          />
          <button onClick={() => createSection.mutate(newSectionName)} className="btn btn-primary">Save</button>
          <button onClick={() => setIsAddingSection(false)} className="btn btn-ghost">Cancel</button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setActiveSection('all')}
          className={activeSection === 'all' ? 'btn btn-primary' : 'btn btn-ghost'}
        >
          All Sections
        </button>
        {sections.map(s => (
          <button
            key={s.id}
            onClick={() => setActiveSection(s.id)}
            className={activeSection === s.id ? 'btn btn-primary' : 'btn btn-ghost'}
          >
            <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: s.color_hex || '#ccc' }} />
            {s.name}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton h-32 rounded-brand" />)}
        </div>
      ) : tables.length === 0 ? (
        <p style={{ color: 'var(--color-text-muted)' }}>No tables found. Add tables to sections first.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {tables.map(t => (
            <div
              key={t.id}
              className="card card-body transition hover:opacity-90 cursor-pointer"
              style={{ borderLeft: `4px solid ${STATUS_COLORS[t.status]}` }}
              onClick={() => {
                const next = t.status === 'available' ? 'occupied' : t.status === 'occupied' ? 'cleaning' : 'available';
                updateTableStatus.mutate({ id: t.id, status: next });
              }}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-semibold" style={{ color: 'var(--color-text)' }}>{t.name}</h3>
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: STATUS_COLORS[t.status] }}
                />
              </div>
              <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{t.section_name}</p>
              <div className="mt-2 flex items-center gap-1 text-xs" style={{ color: 'var(--color-text-muted)' }}>
                <Users className="h-3 w-3" /> {t.capacity} seats
              </div>
              <span className="mt-2 badge capitalize text-[10px]" style={{
                backgroundColor: `${STATUS_COLORS[t.status]}22`,
                color: STATUS_COLORS[t.status],
                borderColor: STATUS_COLORS[t.status]
              }}>
                {t.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
