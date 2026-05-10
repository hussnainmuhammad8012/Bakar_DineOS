'use client';
/**
 * D-001 — Outlet Picker as first-class navigation
 *
 * Sticky outlet picker showing brand → outlet hierarchy with
 * "All Outlets (combined)" and "Single Outlet" modes.
 * Writes to URL query param and React context.
 */
import React, { useState, useCallback, useEffect, createContext, useContext } from 'react';

interface Outlet {
  id: string;
  name: string;
  brand_id: string;
  brand_name: string;
  is_online: boolean;
}

interface OutletContextValue {
  selectedOutletId: string; // 'all' or outlet UUID
  selectedOutlet: Outlet | null;
  outlets: Outlet[];
  setOutlet: (id: string) => void;
  isAllOutlets: boolean;
}

const OutletContext = createContext<OutletContextValue>({
  selectedOutletId: 'all',
  selectedOutlet: null,
  outlets: [],
  setOutlet: () => {},
  isAllOutlets: true,
});

export function useOutletPicker() {
  return useContext(OutletContext);
}

export function OutletPickerProvider({ children }: { children: React.ReactNode }) {
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [selectedOutletId, setSelectedOutletId] = useState<string>('all');

  useEffect(() => {
    // Read from URL on mount
    const params = new URLSearchParams(window.location.search);
    const urlOutlet = params.get('outlet');
    if (urlOutlet) setSelectedOutletId(urlOutlet);

    // Fetch outlets
    fetch('/api/v1/outlets')
      .then(r => r.json())
      .then(data => setOutlets(data.data ?? []))
      .catch(() => {});
  }, []);

  const setOutlet = useCallback((id: string) => {
    setSelectedOutletId(id);
    // Update URL without navigation
    const url = new URL(window.location.href);
    url.searchParams.set('outlet', id);
    window.history.replaceState({}, '', url.toString());
  }, []);

  const selectedOutlet = outlets.find(o => o.id === selectedOutletId) ?? null;

  return (
    <OutletContext.Provider value={{
      selectedOutletId,
      selectedOutlet,
      outlets,
      setOutlet,
      isAllOutlets: selectedOutletId === 'all',
    }}>
      {children}
    </OutletContext.Provider>
  );
}

/**
 * Sticky outlet picker component — displayed in the sidebar or top nav.
 */
export function OutletPicker() {
  const { outlets, selectedOutletId, setOutlet } = useOutletPicker();
  const [isOpen, setIsOpen] = useState(false);

  // Group outlets by brand
  const brands = outlets.reduce<Record<string, { name: string; outlets: Outlet[] }>>((acc, outlet) => {
    if (!acc[outlet.brand_id]) {
      acc[outlet.brand_id] = { name: outlet.brand_name, outlets: [] };
    }
    acc[outlet.brand_id]!.outlets.push(outlet);
    return acc;
  }, {});

  const selectedLabel = selectedOutletId === 'all'
    ? 'All Outlets'
    : outlets.find(o => o.id === selectedOutletId)?.name ?? 'Select Outlet';

  return (
    <div style={{ position: 'relative' }}>
      {/* Trigger button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        style={{
          display: 'flex', alignItems: 'center', gap: '8px',
          padding: '8px 14px', borderRadius: '8px',
          border: '1px solid var(--border-color, #333)',
          background: 'var(--card-bg, #1a1a2e)',
          color: 'var(--text-primary, #fff)',
          cursor: 'pointer', fontSize: '13px', fontWeight: 500,
          width: '100%', justifyContent: 'space-between',
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          🏪 {selectedLabel}
        </span>
        <span style={{ fontSize: '10px', opacity: 0.5 }}>{isOpen ? '▲' : '▼'}</span>
      </button>

      {/* Dropdown */}
      {isOpen && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 998 }} onClick={() => setIsOpen(false)} />
          <div style={{
            position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 999,
            marginTop: '4px', background: 'var(--card-bg, #1a1a2e)',
            border: '1px solid var(--border-color, #333)', borderRadius: '8px',
            maxHeight: '300px', overflowY: 'auto',
            boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
          }}>
            {/* All Outlets option */}
            <button
              onClick={() => { setOutlet('all'); setIsOpen(false); }}
              style={{
                display: 'block', width: '100%', padding: '10px 14px',
                border: 'none', background: selectedOutletId === 'all' ? 'rgba(34,197,94,0.15)' : 'transparent',
                color: selectedOutletId === 'all' ? '#22c55e' : 'var(--text-primary, #ccc)',
                textAlign: 'left', cursor: 'pointer', fontSize: '13px', fontWeight: 600,
                borderBottom: '1px solid var(--border-color, #333)',
              }}
            >
              🌐 All Outlets (Combined)
            </button>

            {/* Grouped by brand */}
            {Object.entries(brands).map(([brandId, brand]) => (
              <div key={brandId}>
                <div style={{
                  padding: '6px 14px', fontSize: '10px',
                  textTransform: 'uppercase', letterSpacing: '1px',
                  color: 'var(--text-muted, #666)', fontWeight: 600,
                  background: 'rgba(255,255,255,0.02)',
                }}>
                  {brand.name}
                </div>
                {brand.outlets.map(outlet => (
                  <button
                    key={outlet.id}
                    onClick={() => { setOutlet(outlet.id); setIsOpen(false); }}
                    style={{
                      display: 'flex', width: '100%', padding: '8px 14px 8px 24px',
                      border: 'none', alignItems: 'center', gap: '8px',
                      background: selectedOutletId === outlet.id ? 'rgba(59,130,246,0.15)' : 'transparent',
                      color: selectedOutletId === outlet.id ? '#3b82f6' : 'var(--text-primary, #ccc)',
                      textAlign: 'left', cursor: 'pointer', fontSize: '13px',
                    }}
                  >
                    <span style={{
                      width: '8px', height: '8px', borderRadius: '50%',
                      background: outlet.is_online ? '#22c55e' : '#ef4444',
                    }} />
                    {outlet.name}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
