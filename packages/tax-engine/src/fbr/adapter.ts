/**
 * packages/tax-engine/src/fbr/adapter.ts
 *
 * FBR POS Integration v3 adapter.
 * Production base: process.env.FBR_API_BASE || 'https://gw.fbr.gov.pk'
 * Sandbox uses the /imsp/ prefix endpoint.
 */
import type { TaxAuthorityAdapter } from '../adapter.ts';
import type {
  PaidOrder, TaxContext, AuthorityCreds,
  SubmitResult, CancelResult, RefundResult,
} from '../types.ts';
import { buildFbrPayload }  from './payload-builder.ts';
import { buildFbrQrPayload } from './qr-generator.ts';

const PROD_BASE    = process.env['FBR_API_BASE']    || 'https://gw.fbr.gov.pk';
const SANDBOX_BASE = process.env['FBR_SANDBOX_BASE'] || 'https://gw.fbr.gov.pk/imsp';
const HMAC_KEY     = process.env['FBR_HMAC_KEY']    || 'change-me-in-production';

function base(creds: AuthorityCreds) {
  if (creds.endpoint_override) return creds.endpoint_override;
  return creds.use_sandbox ? SANDBOX_BASE : PROD_BASE;
}

function headers(creds: AuthorityCreds): Record<string, string> {
  return {
    'Authorization': `Bearer ${creds.api_key}`,
    'PCT-Code':      creds.registration_number,
    'Content-Type':  'application/json',
  };
}

export const FbrAdapter: TaxAuthorityAdapter = {
  code: 'FBR',

  buildPayload(order: PaidOrder, _ctx: TaxContext) {
    return buildFbrPayload(order);
  },

  async submit(payload: unknown, creds: AuthorityCreds): Promise<SubmitResult> {
    const endpoint = creds.use_sandbox
      ? `${base(creds)}/v1/postinvoicedata_sb`
      : `${base(creds)}/imsp/v1/postinvoicedata`;

    const res = await fetch(endpoint, {
      method:  'POST',
      headers: headers(creds),
      body:    JSON.stringify(payload),
      signal:  AbortSignal.timeout(8_000), // 8s timeout per spec
    });

    const body = await res.json();

    if (!res.ok) {
      const err = new Error(`FBR ${res.status}: ${JSON.stringify(body)}`);
      (err as any).status      = res.status;
      (err as any).raw_response = body;
      throw err;
    }

    // FBR returns invoiceNumber + qrData in the success body
    return {
      authority_invoice_number: body.invoiceNumber ?? body.invoice_no ?? '',
      qr_payload:               body.qrData ?? null,
      qr_signature:             null as any,
      raw_response:             body,
    };
  },

  async cancel(invoiceRef: string, creds: AuthorityCreds): Promise<CancelResult> {
    const res = await fetch(`${base(creds)}/imsp/v1/cancelinvoice`, {
      method:  'POST',
      headers: headers(creds),
      body:    JSON.stringify({ invoiceRefNo: invoiceRef }),
      signal:  AbortSignal.timeout(8_000),
    });
    const body = await res.json();
    return { ok: res.ok, raw_response: body };
  },

  async refund(invoiceRef: string, partial: number | null, creds: AuthorityCreds): Promise<RefundResult> {
    const res = await fetch(`${base(creds)}/imsp/v1/refundinvoice`, {
      method:  'POST',
      headers: headers(creds),
      body:    JSON.stringify({ invoiceRefNo: invoiceRef, partialAmount: partial }),
      signal:  AbortSignal.timeout(8_000),
    });
    const body = await res.json();
    return { ok: res.ok, ref_no: body.refundInvoiceNo, raw_response: body };
  },

  buildQrPayload(result: SubmitResult, order: PaidOrder) {
    return buildFbrQrPayload(
      {
        ntn:          order.seller_ntn,
        invoice_no:   result.authority_invoice_number,
        invoice_date: order.created_at_pkt,
        total_amount: order.total_pkr,
        tax_amount:   order.total_tax_pkr,
      },
      HMAC_KEY
    );
  },

  async testConnection(creds: AuthorityCreds): Promise<{ ok: boolean; details: string }> {
    try {
      const res = await fetch(
        `${base(creds)}/imsp/v1/posconfig?regno=${encodeURIComponent(creds.registration_number)}`,
        { method: 'GET', headers: headers(creds), signal: AbortSignal.timeout(5_000) }
      );
      const body = await res.json();
      return { ok: res.ok, details: JSON.stringify(body) };
    } catch (e: any) {
      return { ok: false, details: e.message };
    }
  },
};
