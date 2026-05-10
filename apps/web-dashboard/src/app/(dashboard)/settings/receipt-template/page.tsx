'use client';
/**
 * D-008 — Receipt template editor
 *
 * WYSIWYG-like editor for customizing thermal receipt layouts.
 * Supports:
 *   - Header (logo area, business name, NTN, STRN)
 *   - Footer (custom messages, social media)
 *   - Item columns configuration
 *   - FBR QR code placement
 *   - Live preview as ESC/POS-style monospaced output
 */
import React, { useState, useCallback } from 'react';

interface ReceiptTemplate {
  id?: string;
  name: string;
  header: {
    business_name: boolean;
    address: boolean;
    phone: boolean;
    ntn: boolean;
    strn: boolean;
    custom_line_1: string;
    custom_line_2: string;
  };
  body: {
    show_item_code: boolean;
    show_variant: boolean;
    show_modifiers: boolean;
    show_discount_per_item: boolean;
    columns: ('item' | 'qty' | 'price' | 'total')[];
  };
  footer: {
    show_gst_breakdown: boolean;
    show_service_charge: boolean;
    show_payment_method: boolean;
    fbr_qr_code: boolean;
    thank_you_message: string;
    custom_footer_1: string;
    custom_footer_2: string;
  };
  paper_width: 58 | 80; // mm
}

const DEFAULT_TEMPLATE: ReceiptTemplate = {
  name: 'Default',
  header: {
    business_name: true, address: true, phone: true,
    ntn: true, strn: true,
    custom_line_1: '', custom_line_2: '',
  },
  body: {
    show_item_code: false, show_variant: true,
    show_modifiers: true, show_discount_per_item: false,
    columns: ['item', 'qty', 'price', 'total'],
  },
  footer: {
    show_gst_breakdown: true, show_service_charge: true,
    show_payment_method: true, fbr_qr_code: true,
    thank_you_message: 'Thank you for dining with us!',
    custom_footer_1: '', custom_footer_2: '',
  },
  paper_width: 80,
};

export default function ReceiptTemplateEditor() {
  const [template, setTemplate] = useState<ReceiptTemplate>(DEFAULT_TEMPLATE);
  const [activeTab, setActiveTab] = useState<'header' | 'body' | 'footer'>('header');
  const [saving, setSaving] = useState(false);

  const updateHeader = useCallback((key: string, value: any) => {
    setTemplate(prev => ({ ...prev, header: { ...prev.header, [key]: value } }));
  }, []);

  const updateBody = useCallback((key: string, value: any) => {
    setTemplate(prev => ({ ...prev, body: { ...prev.body, [key]: value } }));
  }, []);

  const updateFooter = useCallback((key: string, value: any) => {
    setTemplate(prev => ({ ...prev, footer: { ...prev.footer, [key]: value } }));
  }, []);

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      await fetch('/api/v1/receipts/template', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(template),
      });
    } catch (err) {
      console.error('Failed to save template:', err);
    } finally {
      setSaving(false);
    }
  }, [template]);

  // Receipt preview renderer (monospaced, thermal printer style)
  const renderPreview = () => {
    const width = template.paper_width === 80 ? 48 : 32; // characters
    const line = '─'.repeat(width);
    const dashes = '-'.repeat(width);
    const center = (text: string) => {
      const pad = Math.max(0, Math.floor((width - text.length) / 2));
      return ' '.repeat(pad) + text;
    };

    const lines: string[] = [];

    // Header
    if (template.header.business_name) lines.push(center('BUNDOO KHAN RESTAURANT'));
    if (template.header.address) lines.push(center('DHA Phase 5, Lahore'));
    if (template.header.phone) lines.push(center('0311-1234567'));
    if (template.header.ntn) lines.push(center('NTN: 1234567-1'));
    if (template.header.strn) lines.push(center('STRN: S1234567'));
    if (template.header.custom_line_1) lines.push(center(template.header.custom_line_1));
    if (template.header.custom_line_2) lines.push(center(template.header.custom_line_2));

    lines.push(line);
    lines.push(`Bill# SBX-001          ${new Date().toLocaleDateString()}`);
    lines.push(`Cashier: Ali Ahmed     Table: A-3`);
    lines.push(dashes);

    // Column headers
    lines.push('ITEM                  QTY   PRICE  TOTAL');
    lines.push(dashes);

    // Sample items
    const items = [
      { name: 'Chicken Karahi', qty: 1, price: 1200, total: 1200 },
      { name: 'Naan', qty: 4, price: 50, total: 200 },
      { name: 'Raita', qty: 2, price: 100, total: 200 },
    ];

    for (const item of items) {
      const nameCol = item.name.padEnd(22);
      const qtyCol = String(item.qty).padStart(3);
      const priceCol = String(item.price).padStart(7);
      const totalCol = String(item.total).padStart(6);
      lines.push(`${nameCol}${qtyCol}${priceCol}${totalCol}`);
      if (template.body.show_variant && item.name === 'Chicken Karahi') {
        lines.push('  └ Full (serves 2-3)');
      }
      if (template.body.show_modifiers && item.name === 'Chicken Karahi') {
        lines.push('  + Extra Gravy (+50)');
      }
    }

    lines.push(dashes);
    lines.push(`${'Subtotal'.padEnd(36)}${'1650'.padStart(width - 36)}`);

    if (template.footer.show_gst_breakdown) {
      lines.push(`${'GST (16%)'.padEnd(36)}${'264'.padStart(width - 36)}`);
    }
    if (template.footer.show_service_charge) {
      lines.push(`${'Service Charge (5%)'.padEnd(36)}${'83'.padStart(width - 36)}`);
    }

    lines.push(line);
    lines.push(`${'TOTAL'.padEnd(36)}${'Rs 1,997'.padStart(width - 36)}`);
    lines.push(line);

    if (template.footer.show_payment_method) {
      lines.push('Payment: Cash Rs 2,000');
      lines.push(`${'Change'.padEnd(36)}${'Rs 3'.padStart(width - 36)}`);
    }

    lines.push('');
    if (template.footer.fbr_qr_code) {
      lines.push(center('[██████████]'));
      lines.push(center('[██      ██]'));
      lines.push(center('[██ FBR  ██]'));
      lines.push(center('[██      ██]'));
      lines.push(center('[██████████]'));
      lines.push(center('Scan for FBR verification'));
    }

    if (template.footer.thank_you_message) {
      lines.push('');
      lines.push(center(template.footer.thank_you_message));
    }
    if (template.footer.custom_footer_1) lines.push(center(template.footer.custom_footer_1));
    if (template.footer.custom_footer_2) lines.push(center(template.footer.custom_footer_2));

    return lines.join('\n');
  };

  const tabBtn = (id: 'header' | 'body' | 'footer', label: string) => (
    <button onClick={() => setActiveTab(id)} style={{
      padding: '8px 20px', border: 'none', borderRadius: '6px', cursor: 'pointer',
      background: activeTab === id ? '#3b82f6' : '#222',
      color: activeTab === id ? '#fff' : '#888', fontWeight: 500, fontSize: '13px',
    }}>{label}</button>
  );

  const toggle = (label: string, checked: boolean, onChange: (v: boolean) => void) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#ccc', cursor: 'pointer' }}>
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
      {label}
    </label>
  );

  return (
    <div style={{ display: 'flex', gap: '24px', padding: '24px', minHeight: 'calc(100vh - 60px)' }}>
      {/* Editor Panel */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <h1 style={{ margin: 0, color: '#fff', fontSize: '20px' }}>Receipt Template Editor</h1>

        <div style={{ display: 'flex', gap: '8px' }}>
          {tabBtn('header', '📋 Header')}
          {tabBtn('body', '📝 Body')}
          {tabBtn('footer', '🏁 Footer')}
        </div>

        <div style={{ background: '#1a1a2e', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {activeTab === 'header' && <>
            {toggle('Show business name', template.header.business_name, v => updateHeader('business_name', v))}
            {toggle('Show address', template.header.address, v => updateHeader('address', v))}
            {toggle('Show phone number', template.header.phone, v => updateHeader('phone', v))}
            {toggle('Show NTN', template.header.ntn, v => updateHeader('ntn', v))}
            {toggle('Show STRN', template.header.strn, v => updateHeader('strn', v))}
            <input placeholder="Custom header line 1" value={template.header.custom_line_1}
              onChange={e => updateHeader('custom_line_1', e.target.value)}
              style={inputStyle} />
            <input placeholder="Custom header line 2" value={template.header.custom_line_2}
              onChange={e => updateHeader('custom_line_2', e.target.value)}
              style={inputStyle} />
          </>}

          {activeTab === 'body' && <>
            {toggle('Show item codes', template.body.show_item_code, v => updateBody('show_item_code', v))}
            {toggle('Show variant names', template.body.show_variant, v => updateBody('show_variant', v))}
            {toggle('Show modifiers', template.body.show_modifiers, v => updateBody('show_modifiers', v))}
            {toggle('Show per-item discount', template.body.show_discount_per_item, v => updateBody('show_discount_per_item', v))}
            <div>
              <label style={{ color: '#888', fontSize: '12px', display: 'block', marginBottom: '6px' }}>Paper Width</label>
              <select value={template.paper_width} onChange={e => setTemplate(prev => ({ ...prev, paper_width: Number(e.target.value) as 58 | 80 }))}
                style={inputStyle}>
                <option value={80}>80mm (Standard)</option>
                <option value={58}>58mm (Compact)</option>
              </select>
            </div>
          </>}

          {activeTab === 'footer' && <>
            {toggle('Show GST breakdown', template.footer.show_gst_breakdown, v => updateFooter('show_gst_breakdown', v))}
            {toggle('Show service charge', template.footer.show_service_charge, v => updateFooter('show_service_charge', v))}
            {toggle('Show payment method', template.footer.show_payment_method, v => updateFooter('show_payment_method', v))}
            {toggle('FBR QR code', template.footer.fbr_qr_code, v => updateFooter('fbr_qr_code', v))}
            <input placeholder="Thank you message" value={template.footer.thank_you_message}
              onChange={e => updateFooter('thank_you_message', e.target.value)}
              style={inputStyle} />
            <input placeholder="Custom footer line 1" value={template.footer.custom_footer_1}
              onChange={e => updateFooter('custom_footer_1', e.target.value)}
              style={inputStyle} />
            <input placeholder="Custom footer line 2" value={template.footer.custom_footer_2}
              onChange={e => updateFooter('custom_footer_2', e.target.value)}
              style={inputStyle} />
          </>}
        </div>

        <button onClick={handleSave} disabled={saving} style={{
          padding: '12px 32px', borderRadius: '8px', border: 'none',
          background: '#22c55e', color: '#fff', fontWeight: 600,
          cursor: 'pointer', alignSelf: 'flex-end',
        }}>
          {saving ? 'Saving...' : '💾 Save Template'}
        </button>
      </div>

      {/* Preview Panel */}
      <div style={{ width: '400px', flexShrink: 0 }}>
        <h3 style={{ color: '#888', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '8px' }}>
          Live Preview ({template.paper_width}mm)
        </h3>
        <div style={{
          background: '#fff', color: '#000', padding: '16px',
          fontFamily: '"Courier New", Courier, monospace',
          fontSize: '11px', lineHeight: '1.5',
          borderRadius: '4px', whiteSpace: 'pre',
          boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
          minHeight: '400px',
        }}>
          {renderPreview()}
        </div>
      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  padding: '10px 14px', borderRadius: '8px', border: '1px solid #333',
  background: '#0f0f1a', color: '#fff', fontSize: '13px', outline: 'none', width: '100%',
};
