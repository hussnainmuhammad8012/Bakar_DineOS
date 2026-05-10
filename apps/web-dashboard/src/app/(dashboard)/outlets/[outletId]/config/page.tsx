'use client';
/**
 * D-004 — Outlet configuration UIs
 *
 * Unified outlet config page with tabs for:
 * - Staff management (invite, role assignment, PIN reset)
 * - Tables/Sections (floor plan config)
 * - Kitchen stations (KDS assignment)
 * - Printers (receipt, kitchen, label)
 * - Tax profiles (NTN, STRN, FBR toggle)
 * - Audit log viewer
 */
import React, { useState, useEffect, useCallback } from 'react';

interface Outlet {
  id: string;
  name: string;
  address: string;
  city: string;
  province: string;
  phone: string;
  ntn: string;
  strn: string;
  fbr_enabled: boolean;
}

interface StaffMember {
  id: string;
  full_name: string;
  email: string;
  role_keys: string[];
  is_active: boolean;
  is_blocked: boolean;
}

const TABS = [
  { id: 'staff', label: '👥 Staff', icon: '👥' },
  { id: 'tables', label: '🪑 Tables', icon: '🪑' },
  { id: 'kitchen', label: '🍳 Kitchen', icon: '🍳' },
  { id: 'printers', label: '🖨️ Printers', icon: '🖨️' },
  { id: 'tax', label: '📋 Tax', icon: '📋' },
  { id: 'audit', label: '📜 Audit', icon: '📜' },
] as const;

export default function OutletConfigPage({ params }: { params: { outletId: string } }) {
  const [activeTab, setActiveTab] = useState<string>('staff');
  const [outlet, setOutlet] = useState<Outlet | null>(null);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch(`/api/v1/outlets/${params.outletId}`).then(r => r.json()),
      fetch('/api/v1/users?is_active=true').then(r => r.json()),
    ]).then(([outletData, staffData]) => {
      setOutlet(outletData.data ?? outletData);
      setStaff(staffData.data ?? []);
    }).catch(console.error).finally(() => setLoading(false));
  }, [params.outletId]);

  if (loading) return <div style={{ padding: '40px', color: '#888' }}>Loading outlet config...</div>;

  return (
    <div style={{ padding: '24px' }}>
      <h1 style={{ color: '#fff', fontSize: '22px', margin: '0 0 20px' }}>
        ⚙️ {outlet?.name ?? 'Outlet'} — Configuration
      </h1>

      {/* Tab Bar */}
      <div style={{ display: 'flex', gap: '4px', marginBottom: '20px', borderBottom: '1px solid #333', paddingBottom: '8px' }}>
        {TABS.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            style={{
              padding: '8px 18px', border: 'none', borderRadius: '6px 6px 0 0',
              background: activeTab === tab.id ? '#1a1a2e' : 'transparent',
              color: activeTab === tab.id ? '#3b82f6' : '#888',
              cursor: 'pointer', fontWeight: 500, fontSize: '13px',
              borderBottom: activeTab === tab.id ? '2px solid #3b82f6' : '2px solid transparent',
            }}>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div style={{ background: '#1a1a2e', borderRadius: '12px', padding: '24px', minHeight: '400px' }}>
        {activeTab === 'staff' && <StaffPanel staff={staff} outletId={params.outletId} />}
        {activeTab === 'tables' && <TablesPanel outletId={params.outletId} />}
        {activeTab === 'kitchen' && <KitchenPanel outletId={params.outletId} />}
        {activeTab === 'printers' && <PrinterPanel outletId={params.outletId} />}
        {activeTab === 'tax' && <TaxPanel outlet={outlet} />}
        {activeTab === 'audit' && <AuditPanel outletId={params.outletId} />}
      </div>
    </div>
  );
}

function StaffPanel({ staff, outletId }: { staff: StaffMember[]; outletId: string }) {
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
        <h3 style={{ color: '#fff', margin: 0 }}>Staff Members</h3>
        <button style={addBtnStyle}>+ Invite Staff</button>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #333' }}>
            <th style={thStyle}>Name</th><th style={thStyle}>Email</th>
            <th style={thStyle}>Roles</th><th style={thStyle}>Status</th><th style={thStyle}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {staff.map(s => (
            <tr key={s.id} style={{ borderBottom: '1px solid #222' }}>
              <td style={tdStyle}>{s.full_name}</td>
              <td style={tdStyle}>{s.email ?? '—'}</td>
              <td style={tdStyle}>{(s.role_keys ?? []).join(', ')}</td>
              <td style={tdStyle}>
                <span style={{ color: s.is_blocked ? '#ef4444' : s.is_active ? '#22c55e' : '#888' }}>
                  {s.is_blocked ? '🔒 Blocked' : s.is_active ? '✅ Active' : '⏸️ Inactive'}
                </span>
              </td>
              <td style={tdStyle}>
                <button style={smallBtnStyle}>Edit</button>
                <button style={smallBtnStyle}>Reset PIN</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TablesPanel({ outletId }: { outletId: string }) {
  const [sections, setSections] = useState<any[]>([]);

  useEffect(() => {
    fetch(`/api/v1/outlets/${outletId}/sections`)
      .then(r => r.json())
      .then(data => setSections(data.data ?? []))
      .catch(() => {});
  }, [outletId]);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
        <h3 style={{ color: '#fff', margin: 0 }}>Sections & Tables</h3>
        <button style={addBtnStyle}>+ Add Section</button>
      </div>
      {sections.length === 0 && <p style={{ color: '#888' }}>No sections configured. Add a section to start.</p>}
      {sections.map((sec: any) => (
        <div key={sec.id} style={{ marginBottom: '16px', padding: '12px', background: '#0f0f1a', borderRadius: '8px' }}>
          <h4 style={{ color: '#fff', margin: '0 0 8px' }}>{sec.name}</h4>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {(sec.tables ?? []).map((t: any) => (
              <div key={t.id} style={{ padding: '8px 16px', background: '#1a1a2e', borderRadius: '6px', border: '1px solid #333', color: '#ccc', fontSize: '13px' }}>
                Table {t.table_number} (👤{t.capacity})
              </div>
            ))}
            <button style={{ ...smallBtnStyle, padding: '8px 12px' }}>+ Add Table</button>
          </div>
        </div>
      ))}
    </div>
  );
}

function KitchenPanel({ outletId }: { outletId: string }) {
  return (
    <div>
      <h3 style={{ color: '#fff', margin: '0 0 16px' }}>Kitchen Stations</h3>
      <p style={{ color: '#888' }}>Configure kitchen display stations and assign menu categories.</p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '16px' }}>
        {['Main Kitchen', 'Grill Station', 'Beverage Bar', 'Dessert Station'].map(name => (
          <div key={name} style={{ padding: '16px', background: '#0f0f1a', borderRadius: '8px', border: '1px solid #333' }}>
            <h4 style={{ color: '#fff', margin: '0 0 4px' }}>{name}</h4>
            <p style={{ color: '#888', margin: 0, fontSize: '12px' }}>Assign categories →</p>
          </div>
        ))}
      </div>
      <button style={{ ...addBtnStyle, marginTop: '16px' }}>+ Add Station</button>
    </div>
  );
}

function PrinterPanel({ outletId }: { outletId: string }) {
  return (
    <div>
      <h3 style={{ color: '#fff', margin: '0 0 16px' }}>Printers</h3>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead><tr style={{ borderBottom: '1px solid #333' }}>
          <th style={thStyle}>Name</th><th style={thStyle}>Type</th>
          <th style={thStyle}>IP/Port</th><th style={thStyle}>Status</th>
        </tr></thead>
        <tbody>
          {[
            { name: 'Receipt Printer', type: 'ESC/POS', address: '192.168.1.100:9100', online: true },
            { name: 'Kitchen Printer', type: 'ESC/POS', address: '192.168.1.101:9100', online: false },
          ].map((p, i) => (
            <tr key={i} style={{ borderBottom: '1px solid #222' }}>
              <td style={tdStyle}>{p.name}</td>
              <td style={tdStyle}>{p.type}</td>
              <td style={tdStyle}><code style={{ color: '#3b82f6' }}>{p.address}</code></td>
              <td style={tdStyle}>
                <span style={{ color: p.online ? '#22c55e' : '#ef4444' }}>{p.online ? '🟢 Online' : '🔴 Offline'}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button style={{ ...addBtnStyle, marginTop: '16px' }}>+ Add Printer</button>
    </div>
  );
}

function TaxPanel({ outlet }: { outlet: Outlet | null }) {
  if (!outlet) return null;
  return (
    <div>
      <h3 style={{ color: '#fff', margin: '0 0 16px' }}>Tax Configuration</h3>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
        <div>
          <label style={labelStyle}>NTN (National Tax Number)</label>
          <input defaultValue={outlet.ntn} style={inputStyle} />
        </div>
        <div>
          <label style={labelStyle}>STRN (Sales Tax Registration)</label>
          <input defaultValue={outlet.strn} style={inputStyle} />
        </div>
        <div>
          <label style={labelStyle}>FBR Integration</label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#ccc' }}>
            <input type="checkbox" defaultChecked={outlet.fbr_enabled} />
            {outlet.fbr_enabled ? 'Enabled' : 'Disabled'}
          </label>
        </div>
        <div>
          <label style={labelStyle}>GST Rate</label>
          <input defaultValue="16" style={inputStyle} type="number" />
          <span style={{ color: '#888', fontSize: '11px' }}>%</span>
        </div>
      </div>
      <button style={{ ...addBtnStyle, marginTop: '20px' }}>💾 Save Tax Settings</button>
    </div>
  );
}

function AuditPanel({ outletId }: { outletId: string }) {
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    fetch(`/api/v1/menu/audit?outlet_id=${outletId}&limit=50`)
      .then(r => r.json())
      .then(data => setLogs(data.data ?? []))
      .catch(() => {});
  }, [outletId]);

  return (
    <div>
      <h3 style={{ color: '#fff', margin: '0 0 16px' }}>Audit Log</h3>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead><tr style={{ borderBottom: '1px solid #333' }}>
          <th style={thStyle}>Time</th><th style={thStyle}>Action</th>
          <th style={thStyle}>Module</th><th style={thStyle}>Resource</th>
        </tr></thead>
        <tbody>
          {logs.map((log: any, i: number) => (
            <tr key={i} style={{ borderBottom: '1px solid #222' }}>
              <td style={tdStyle}>{new Date(log.occurred_at).toLocaleString()}</td>
              <td style={tdStyle}>{log.action}</td>
              <td style={tdStyle}>{log.module}</td>
              <td style={tdStyle}>{log.resource_type}:{log.resource_id?.slice(0, 8)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const thStyle: React.CSSProperties = { textAlign: 'left', padding: '8px', color: '#888', fontSize: '12px' };
const tdStyle: React.CSSProperties = { padding: '8px', color: '#ccc', fontSize: '13px' };
const inputStyle: React.CSSProperties = { padding: '10px 14px', borderRadius: '8px', border: '1px solid #333', background: '#0f0f1a', color: '#fff', fontSize: '13px', width: '100%' };
const labelStyle: React.CSSProperties = { display: 'block', color: '#888', fontSize: '12px', marginBottom: '4px' };
const addBtnStyle: React.CSSProperties = { padding: '8px 18px', borderRadius: '6px', border: 'none', background: '#22c55e', color: '#fff', fontWeight: 600, cursor: 'pointer', fontSize: '13px' };
const smallBtnStyle: React.CSSProperties = { padding: '4px 10px', borderRadius: '4px', border: '1px solid #444', background: 'transparent', color: '#ccc', cursor: 'pointer', fontSize: '12px', marginRight: '4px' };
