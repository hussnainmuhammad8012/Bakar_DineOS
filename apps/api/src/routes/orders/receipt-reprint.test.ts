import { describe, expect, it } from 'vitest';
import { resolveReprintTerminalId } from './receipt-reprint.ts';

describe('resolveReprintTerminalId', () => {
  it('preserves a valid POS device UUID', () => {
    expect(resolveReprintTerminalId('7b7a51ef-13f0-4c7c-9e64-2b16ac28c0a9')).toBe(
      '7b7a51ef-13f0-4c7c-9e64-2b16ac28c0a9',
    );
  });

  it('uses the web dashboard sentinel when no POS device UUID exists', () => {
    expect(resolveReprintTerminalId(undefined)).toBe(
      '00000000-0000-4000-8000-000000000000',
    );
    expect(resolveReprintTerminalId('192.0.2.10')).toBe(
      '00000000-0000-4000-8000-000000000000',
    );
  });
});
