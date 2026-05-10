/**
 * packages/tax-engine/src/provincial/adapter.ts
 *
 * Stub adapter for provincial authorities (PRA, SRB, KPRA, BRA, ICT).
 * Each shares the same interface as FBR but calls a different endpoint.
 * The API payload schemas vary per authority; at MVP they forward to the
 * FBR-compatible endpoints many provinces expose.
 * These stubs are ready to be fleshed out per authority API spec.
 */
import type { TaxAuthorityAdapter } from '../adapter.ts';
import type {
  PaidOrder, TaxContext, AuthorityCreds, AuthorityCode,
  SubmitResult, CancelResult, RefundResult,
} from '../types.ts';
import { buildFbrQrPayload } from '../fbr/qr-generator.ts';

const HMAC_KEY = process.env['FBR_HMAC_KEY'] || 'change-me-in-production';

function makeProvincialAdapter(code: AuthorityCode): TaxAuthorityAdapter {
  return {
    code,

    buildPayload(order: PaidOrder, _ctx: TaxContext) {
      // Provincial payloads largely mirror FBR — extend per authority spec
      return { authority: code, order_id: order.id, plt_ref: order.plt_ref_no };
    },

    async submit(payload: unknown, creds: AuthorityCreds): Promise<SubmitResult> {
      const endpoint = creds.endpoint_override ||
        process.env[`${code}_API_BASE`] ||
        `https://${code.toLowerCase()}.gov.pk/api/v1/invoice`;

      const res = await fetch(endpoint, {
        method:  'POST',
        headers: {
          'Authorization': `Bearer ${creds.api_key}`,
          'Content-Type':  'application/json',
        },
        body:   JSON.stringify(payload),
        signal: AbortSignal.timeout(8_000),
      });
      const body = await res.json();
      if (!res.ok) throw Object.assign(new Error(`${code} ${res.status}`), { raw_response: body });
      return {
        authority_invoice_number: body.invoice_number ?? body.invoiceNo ?? '',
        qr_payload:               body.qrData ?? null,
        qr_signature:             null as any,
        raw_response:             body,
      };
    },

    async cancel(_invoiceRef: string, _creds: AuthorityCreds): Promise<CancelResult> {
      return { ok: true, raw_response: { note: `${code} cancel — not yet implemented` } };
    },

    async refund(_invoiceRef: string, _partial: number | null, _creds: AuthorityCreds): Promise<RefundResult> {
      return { ok: true, raw_response: { note: `${code} refund — not yet implemented` } };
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
      const endpoint = creds.endpoint_override ||
        process.env[`${code}_API_BASE`] ||
        `https://${code.toLowerCase()}.gov.pk/api/v1/health`;
      try {
        const res = await fetch(endpoint, {
          method:  'GET',
          headers: { 'Authorization': `Bearer ${creds.api_key}` },
          signal:  AbortSignal.timeout(5_000),
        });
        return { ok: res.ok, details: `HTTP ${res.status}` };
      } catch (e: any) {
        return { ok: false, details: e.message };
      }
    },
  };
}

export const PraAdapter:  TaxAuthorityAdapter = makeProvincialAdapter('PRA');
export const SrbAdapter:  TaxAuthorityAdapter = makeProvincialAdapter('SRB');
export const KpraAdapter: TaxAuthorityAdapter = makeProvincialAdapter('KPRA');
export const BraAdapter:  TaxAuthorityAdapter = makeProvincialAdapter('BRA');
export const IctAdapter:  TaxAuthorityAdapter = makeProvincialAdapter('ICT');
