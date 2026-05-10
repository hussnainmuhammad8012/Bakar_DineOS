'use client';
/**
 * OutletPicker — D-001
 *
 * Sticky first-class navigation component showing:
 *   Brand → Outlet hierarchy with "All Outlets (combined)" and single-outlet modes.
 *
 * Writes to Zustand outletStore + syncs to URL search param ?outlet=all|<id>.
 */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useOutletStore, type OutletInfo } from '@/store/outletStore';

export default function OutletPicker() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { scope, brands, outlets, isLoading, setScope, setOutlets, setLoading, getSelectedOutlet } =
    useOutletStore();

  const [open, setOpen] = useState(false);

  // Sync URL → store on mount
  useEffect(() => {
    const urlScope = searchParams.get('outlet');
    if (urlScope && urlScope !== scope) setScope(urlScope);
  }, []);

  // Fetch outlets on mount
  useEffect(() => {
    async function fetchOutlets() {
      setLoading(true);
      try {
        const res = await fetch('/api/outlets/picker', { credentials: 'include' });
        if (res.ok) setOutlets(await res.json());
      } catch {
        // Silently fail — picker still works with cached data
      } finally {
        setLoading(false);
      }
    }
    fetchOutlets();
    const interval = setInterval(fetchOutlets, 120_000);
    return () => clearInterval(interval);
  }, []);

  // Close on outside click
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setOpen(false);
    }
    if (open) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const handleSelect = useCallback(
    (newScope: 'all' | string) => {
      setScope(newScope);
      setOpen(false);
      const params = new URLSearchParams(searchParams.toString());
      params.set('outlet', newScope);
      router.replace(`${pathname}?${params.toString()}`);
    },
    [pathname, router, searchParams, setScope]
  );

  const selectedOutlet = getSelectedOutlet();
  const label = scope === 'all' ? '🏢 All Outlets' : selectedOutlet ? `🏪 ${selectedOutlet.name}` : '🏪 Select Outlet';
  const onlineCount = outlets.filter((o) => o.is_online).length;

  return (
    <div ref={dropdownRef} style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '6px 14px', borderRadius: 999,
          background: open ? 'rgba(31,122,77,0.15)' : 'var(--card)',
          border: open ? '1px solid #1F7A4D' : '1px solid var(--border)',
          color: 'var(--foreground)', fontSize: 13, fontWeight: 600,
          cursor: 'pointer', whiteSpace: 'nowrap', minHeight: 36,
          transition: 'all 100ms',
        }}
      >
        <span>{label}</span>
        {isLoading && <span style={{ fontSize: 10, opacity: 0.6 }}>⟳</span>}
        {!isLoading && outlets.length > 0 && (
          <span style={{
            fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 10,
            background: onlineCount === outlets.length ? 'rgba(34,197,94,0.15)' : 'rgba(245,158,11,0.15)',
            color: onlineCount === outlets.length ? '#22C55E' : '#F59E0B',
          }}>
            {onlineCount}/{outlets.length} online
          </span>
        )}
        <span style={{ fontSize: 10, opacity: 0.5 }}>{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div
          role="listbox"
          style={{
            position: 'absolute', top: 'calc(100% + 6px)', left: 0, zIndex: 200,
            background: 'var(--card)', border: '1px solid var(--border)',
            borderRadius: 12, boxShadow: '0 8px 32px rgba(0,0,0,0.35)',
            minWidth: 280, maxWidth: 360, overflow: 'hidden',
          }}
        >
          <OutletOption
            label="All Outlets (Combined)"
            sublabel={`${outlets.length} outlet${outlets.length !== 1 ? 's' : ''}`}
            icon="🏢" selected={scope === 'all'}
            onClick={() => handleSelect('all')}
          />
          {brands.length > 0 && <div style={{ height: 1, background: 'var(--border)', margin: '4px 0' }} />}
          {brands.map((brand) => (
            <div key={brand.brand_id}>
              <div style={{ padding: '6px 14px 4px', fontSize: 10, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {brand.brand_name}
              </div>
              {brand.outlets.map((outlet) => (
                <OutletOption
                  key={outlet.id}
                  label={outlet.name}
                  sublabel={outlet.is_online ? `${outlet.active_orders} active order${outlet.active_orders !== 1 ? 's' : ''}` : 'Offline'}
                  icon={outlet.is_online ? '🟢' : '🔴'}
                  selected={scope === outlet.id}
                  onClick={() => handleSelect(outlet.id)}
                  indent
                />
              ))}
            </div>
          ))}
          {outlets.length === 0 && !isLoading && (
            <div style={{ padding: '16px 14px', color: 'var(--muted-foreground)', fontSize: 13 }}>No outlets found</div>
          )}
        </div>
      )}
    </div>
  );
}

function OutletOption({ label, sublabel, icon, selected, onClick, indent = false }: {
  label: string; sublabel: string; icon: string;
  selected: boolean; onClick: () => void; indent?: boolean;
}) {
  return (
    <button
      role="option" aria-selected={selected} onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 10,
        width: '100%', padding: `9px ${indent ? 20 : 14}px`,
        background: selected ? 'rgba(31,122,77,0.1)' : 'none',
        border: 'none',
        borderLeft: selected ? '3px solid #1F7A4D' : '3px solid transparent',
        cursor: 'pointer', textAlign: 'left', transition: 'background 80ms',
      }}
      onMouseEnter={(e) => { if (!selected) (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.04)'; }}
      onMouseLeave={(e) => { if (!selected) (e.currentTarget as HTMLElement).style.background = 'none'; }}
    >
      <span style={{ fontSize: 14, flexShrink: 0 }}>{icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: selected ? 700 : 500, color: 'var(--foreground)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</div>
        <div style={{ fontSize: 11, color: 'var(--muted-foreground)', marginTop: 1 }}>{sublabel}</div>
      </div>
      {selected && <span style={{ color: '#1F7A4D', fontSize: 14, flexShrink: 0 }}>✓</span>}
    </button>
  );
}
