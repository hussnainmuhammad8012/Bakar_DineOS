/**
 * packages/tax-engine/src/adapter.ts
 *
 * TaxAuthorityAdapter interface (Part 10.2).
 * Every concrete adapter implements this contract.
 */
import type {
  PaidOrder, TaxContext, AuthorityCreds,
  SubmitResult, CancelResult, RefundResult, AuthorityCode,
} from './types.ts';

export interface TaxAuthorityAdapter {
  readonly code: AuthorityCode;

  /** Build the authority-specific payload from a paid order */
  buildPayload(order: PaidOrder, ctx: TaxContext): unknown;

  /** Submit the payload to the authority, returns structured result */
  submit(payload: unknown, creds: AuthorityCreds): Promise<SubmitResult>;

  /** Cancel a previously-submitted invoice (for voids) */
  cancel(invoiceRef: string, creds: AuthorityCreds): Promise<CancelResult>;

  /** Partial or full refund linkage */
  refund(invoiceRef: string, partial: number | null, creds: AuthorityCreds): Promise<RefundResult>;

  /** Build QR payload + HMAC signature from submit result */
  buildQrPayload(result: SubmitResult, order: PaidOrder): { payload: string; signature: string };

  /** Connectivity test — returns ok + diagnostic message */
  testConnection(creds: AuthorityCreds): Promise<{ ok: boolean; details: string }>;
}
