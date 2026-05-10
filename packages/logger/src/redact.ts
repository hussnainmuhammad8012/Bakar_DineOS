// PII field names that must never appear in logs.
// Matches plan Part 13.2: "logger sanitizer drops fields matching this pattern".
const REDACT_PATHS = [
  'pin',
  'password',
  'password_hash',
  'pin_hash',
  'api_key',
  'api_secret',
  'secret',
  'token',
  'refresh_token',
  'access_token',
  'cnic',
  'phone',
  'customer_phone',
  'address',
  'delivery_address',
  'totp_secret',
  'license_key',
  'key_value',
  'key_signature',
  'fingerprint_hash',
  'device_pubkey',
  'encrypted_api_key',
  'encrypted_api_secret',
  'encrypted_webhook_secret',
  'integrity_salt',
  'webhook_secret',
];

// Build pino redact paths including nested variants
export function buildRedactPaths(): string[] {
  const paths: string[] = [];
  for (const field of REDACT_PATHS) {
    paths.push(field);
    paths.push(`*.${field}`);
    paths.push(`*.*.${field}`);
    paths.push(`req.body.${field}`);
    paths.push(`req.headers.authorization`);
    paths.push(`req.headers['x-device-sig']`);
  }
  return [...new Set(paths)];
}
