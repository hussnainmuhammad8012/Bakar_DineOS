/**
 * B-019 — Provincial tax adapter wiring
 *
 * Pakistan has multiple provincial tax authorities:
 *   - FBR (Federal Board of Revenue) — nationwide
 *   - PRA (Punjab Revenue Authority) — Punjab province
 *   - SRB (Sindh Revenue Board) — Sindh province
 *   - KPRA (KP Revenue Authority) — Khyber Pakhtunkhwa
 *   - BRA (Balochistan Revenue Authority) — Balochistan
 *
 * This module resolves which adapters apply to a given outlet based on
 * its province, builds the fiscal payload per adapter, and enqueues
 * FBR/provincial submissions via BullMQ.
 */

export type Province = 'punjab' | 'sindh' | 'kpk' | 'balochistan' | 'ict' | 'ajk' | 'gb';
export type TaxAuthority = 'FBR' | 'PRA' | 'SRB' | 'KPRA' | 'BRA';

interface TaxAdapterConfig {
  authority: TaxAuthority;
  province: Province[];
  apiBaseUrl: string;
  envSecretKey: string; // env var holding the API key
  envPosIdKey: string;  // env var holding the POS registration ID
  submitEndpoint: string;
  cancelEndpoint: string;
  testEndpoint: string;
}

/**
 * Registry of all supported tax adapters.
 * Each outlet may have 1 or more adapters active based on its province.
 */
export const TAX_ADAPTER_REGISTRY: TaxAdapterConfig[] = [
  {
    authority: 'FBR',
    province: ['punjab', 'sindh', 'kpk', 'balochistan', 'ict', 'ajk', 'gb'], // nationwide
    apiBaseUrl: 'https://gw.fbr.gov.pk/imsp/v1',
    envSecretKey: 'FBR_API_KEY',
    envPosIdKey: 'FBR_POS_ID',
    submitEndpoint: '/api/IMSFiscal/FiscalData',
    cancelEndpoint: '/api/IMSFiscal/CancelInvoice',
    testEndpoint: '/api/IMSFiscal/TestConnection',
  },
  {
    authority: 'PRA',
    province: ['punjab'],
    apiBaseUrl: 'https://tax.punjab.gov.pk/api/v1',
    envSecretKey: 'PRA_API_KEY',
    envPosIdKey: 'PRA_POS_ID',
    submitEndpoint: '/invoice/submit',
    cancelEndpoint: '/invoice/cancel',
    testEndpoint: '/connection/test',
  },
  {
    authority: 'SRB',
    province: ['sindh'],
    apiBaseUrl: 'https://e-filing.srb.gos.pk/api',
    envSecretKey: 'SRB_API_KEY',
    envPosIdKey: 'SRB_POS_ID',
    submitEndpoint: '/invoice/submit',
    cancelEndpoint: '/invoice/cancel',
    testEndpoint: '/connection/test',
  },
  {
    authority: 'KPRA',
    province: ['kpk'],
    apiBaseUrl: 'https://taxpayer.kpra.gov.pk/api',
    envSecretKey: 'KPRA_API_KEY',
    envPosIdKey: 'KPRA_POS_ID',
    submitEndpoint: '/invoice/submit',
    cancelEndpoint: '/invoice/cancel',
    testEndpoint: '/connection/test',
  },
  {
    authority: 'BRA',
    province: ['balochistan'],
    apiBaseUrl: 'https://bra.gob.pk/api',
    envSecretKey: 'BRA_API_KEY',
    envPosIdKey: 'BRA_POS_ID',
    submitEndpoint: '/invoice/submit',
    cancelEndpoint: '/invoice/cancel',
    testEndpoint: '/connection/test',
  },
];

/**
 * Resolve which tax adapters apply to a given outlet.
 *
 * @param outletProvince - The province where the outlet is located
 * @param enabledAuthorities - Authorities the tenant has enabled (from outlet_tax_profiles)
 * @returns Array of applicable adapter configurations
 */
export function resolveAdapters(
  outletProvince: Province,
  enabledAuthorities?: TaxAuthority[],
): TaxAdapterConfig[] {
  return TAX_ADAPTER_REGISTRY.filter(adapter => {
    // Must apply to this province
    if (!adapter.province.includes(outletProvince)) return false;
    // If tenant has specified enabled authorities, filter to those
    if (enabledAuthorities && !enabledAuthorities.includes(adapter.authority)) return false;
    // Must have credentials configured
    if (!process.env[adapter.envSecretKey]) return false;
    return true;
  });
}

/**
 * FBR-specific fiscal invoice payload builder.
 *
 * Builds the JSON payload required by the FBR POS integration API
 * from a completed order.
 */
export interface FiscalInvoiceInput {
  order: {
    id: string;
    bill_number: string;
    order_type: string;
    subtotal_pkr: number;
    discount_pkr: number;
    gst_pct: number;
    gst_pkr: number;
    service_charge_pkr: number;
    total_pkr: number;
    created_at: string;
    items: Array<{
      name: string;
      qty: number;
      unit_price_pkr: number;
      line_total_pkr: number;
      gst_pct: number;
    }>;
  };
  outlet: {
    ntn: string;
    strn: string;
    business_name: string;
    address: string;
    city: string;
    province: Province;
  };
  posId: string;
}

export function buildFbrPayload(input: FiscalInvoiceInput): Record<string, unknown> {
  return {
    InvoiceNumber: input.order.bill_number,
    POSID: input.posId,
    USIN: input.order.id,
    DateTime: input.order.created_at,
    BuyerNTN: '',
    BuyerCNIC: '',
    BuyerName: '',
    BuyerPhoneNumber: '',
    TotalBillAmount: input.order.total_pkr,
    TotalQuantity: input.order.items.reduce((sum, item) => sum + item.qty, 0),
    TotalSaleValue: input.order.subtotal_pkr,
    TotalTaxCharged: input.order.gst_pkr,
    Discount: input.order.discount_pkr,
    FurtherTax: 0,
    PaymentMode: 1, // 1=Cash, 2=Card, 3=Mixed
    RefUSIN: '',
    InvoiceType: 1, // 1=Regular, 2=Debit, 3=Credit
    Items: input.order.items.map((item, idx) => ({
      ItemCode: String(idx + 1),
      ItemName: item.name,
      Quantity: item.qty,
      PCTCode: '',
      TaxRate: item.gst_pct,
      SaleValue: item.unit_price_pkr * item.qty,
      TotalAmount: item.line_total_pkr,
      TaxCharged: item.line_total_pkr * (item.gst_pct / 100),
      Discount: 0,
      FurtherTax: 0,
      InvoiceType: 1,
      RefUSIN: '',
    })),
  };
}

/**
 * Build a generic provincial invoice payload.
 * PRA/SRB/KPRA/BRA use a similar format.
 */
export function buildProvincialPayload(
  input: FiscalInvoiceInput,
  authority: TaxAuthority,
): Record<string, unknown> {
  return {
    authority,
    invoice_number: input.order.bill_number,
    pos_id: input.posId,
    invoice_id: input.order.id,
    invoice_date: input.order.created_at,
    business_ntn: input.outlet.ntn,
    business_strn: input.outlet.strn,
    business_name: input.outlet.business_name,
    business_address: input.outlet.address,
    subtotal: input.order.subtotal_pkr,
    discount: input.order.discount_pkr,
    tax_rate: input.order.gst_pct,
    tax_amount: input.order.gst_pkr,
    service_charge: input.order.service_charge_pkr,
    total: input.order.total_pkr,
    items: input.order.items.map(item => ({
      name: item.name,
      quantity: item.qty,
      unit_price: item.unit_price_pkr,
      total: item.line_total_pkr,
      tax_rate: item.gst_pct,
    })),
  };
}

/**
 * Submit a fiscal invoice to all applicable tax authorities.
 *
 * For each authority, creates a `fiscal_invoices` row and enqueues
 * the submission job.
 */
export async function submitFiscalInvoice(
  pool: any,
  order: FiscalInvoiceInput['order'],
  outlet: FiscalInvoiceInput['outlet'],
  tenantId: string,
  getQueue: (name: string) => any,
): Promise<{ submitted: TaxAuthority[]; skipped: TaxAuthority[] }> {
  const adapters = resolveAdapters(outlet.province);
  const submitted: TaxAuthority[] = [];
  const skipped: TaxAuthority[] = [];

  for (const adapter of adapters) {
    const posId = process.env[adapter.envPosIdKey] ?? '';
    if (!posId) {
      skipped.push(adapter.authority);
      continue;
    }

    const input: FiscalInvoiceInput = { order, outlet, posId };

    // Build payload based on authority
    const payload = adapter.authority === 'FBR'
      ? buildFbrPayload(input)
      : buildProvincialPayload(input, adapter.authority);

    // Insert fiscal_invoices row
    const invoiceId = require('crypto').randomUUID();
    await pool.query(
      `INSERT INTO fiscal_invoices
        (id, tenant_id, order_id, authority, payload, status, created_at)
       VALUES ($1, $2, $3, $4, $5, 'pending', NOW())`,
      [invoiceId, tenantId, order.id, adapter.authority, JSON.stringify(payload)],
    );

    // Enqueue submission job
    const queue = getQueue('fbr-submission');
    if (queue) {
      await queue.add('submit', {
        fiscal_invoice_id: invoiceId,
        authority: adapter.authority,
        api_base_url: adapter.apiBaseUrl,
        endpoint: adapter.submitEndpoint,
        payload,
        tenant_id: tenantId,
      });
      submitted.push(adapter.authority);
    } else {
      skipped.push(adapter.authority);
    }
  }

  return { submitted, skipped };
}

/**
 * Test connection to a specific tax authority.
 */
export async function testTaxConnection(
  authority: TaxAuthority,
): Promise<{ success: boolean; latency_ms: number; error?: string }> {
  const adapter = TAX_ADAPTER_REGISTRY.find(a => a.authority === authority);
  if (!adapter) {
    return { success: false, latency_ms: 0, error: `Unknown authority: ${authority}` };
  }

  const apiKey = process.env[adapter.envSecretKey];
  if (!apiKey) {
    return { success: false, latency_ms: 0, error: `API key not configured: ${adapter.envSecretKey}` };
  }

  const start = Date.now();
  try {
    const response = await fetch(`${adapter.apiBaseUrl}${adapter.testEndpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ test: true }),
      signal: AbortSignal.timeout(10000), // 10s timeout
    });

    const latency = Date.now() - start;
    if (response.ok) {
      return {
        success: true,
        latency_ms: latency,
      };
    } else {
      return {
        success: false,
        latency_ms: latency,
        error: `HTTP ${response.status}`,
      };
    }
  } catch (err: any) {
    return {
      success: false,
      latency_ms: Date.now() - start,
      error: err.message,
    };
  }
}
