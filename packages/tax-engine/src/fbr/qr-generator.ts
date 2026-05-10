/**
 * packages/tax-engine/src/fbr/qr-generator.ts
 *
 * Generates the FBR-spec QR payload string + HMAC-SHA256 signature.
 * Part 10.1 — QR code on receipt.
 *
 * The actual bitmap rendering is done at print time in packages/printer.
 * This module just produces the data; the printer converts to ESC/POS bits.
 */
import { createHmac } from 'crypto';
import type { FbrQrData } from '../types.ts';

/** Returns the JSON-encoded QR string and its HMAC-SHA256 signature */
export function buildFbrQrPayload(
  data: FbrQrData,
  hmacKey: string
): { payload: string; signature: string } {
  const payload = JSON.stringify({
    ntn:            data.ntn,
    invoice_no:     data.invoice_no,
    invoice_date:   data.invoice_date,
    total_amount:   data.total_amount,
    tax_amount:     data.tax_amount,
  });

  const signature = createHmac('sha256', hmacKey)
    .update(payload)
    .digest('base64');

  return { payload, signature };
}

/**
 * Builds the "offline / pending" fallback QR that is printed when the
 * device cannot reach the FBR server at payment time.
 * The auditor can scan this and see our local PLT number + SHA256 for later
 * reconciliation once the device reconnects.
 */
export function buildOfflineFallbackQr(pltRefNo: string): string {
  return JSON.stringify({ type: 'local_pending', plt: pltRefNo });
}
