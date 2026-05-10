/**
 * packages/tax-engine/src/registry.ts
 *
 * Maps outlet.province + enabled feature flags → the set of adapters to use.
 * An order can require BOTH FBR (national) and a provincial authority.
 * Part 10.2 — auto-detection.
 */
import type { TaxAuthorityAdapter } from './adapter.ts';
import type { AuthorityCode, ComplianceFlag } from './types.ts';
import { PROVINCE_AUTHORITY_MAP } from './types.ts';
import { FbrAdapter }  from './fbr/adapter.ts';
import { PraAdapter, SrbAdapter, KpraAdapter, BraAdapter, IctAdapter } from './provincial/adapter.ts';

const ALL_ADAPTERS: Record<AuthorityCode, TaxAuthorityAdapter> = {
  FBR:  FbrAdapter,
  PRA:  PraAdapter,
  SRB:  SrbAdapter,
  KPRA: KpraAdapter,
  BRA:  BraAdapter,
  ICT:  IctAdapter,
};

// Maps authority code → the feature flag that must be ON for submissions to fire
const AUTHORITY_FLAG: Record<AuthorityCode, ComplianceFlag> = {
  FBR:  'fbr_compliance',
  PRA:  'pra_compliance',
  SRB:  'srb_compliance',
  KPRA: 'kpra_compliance',
  BRA:  'bra_compliance',
  ICT:  'fbr_compliance', // ICT uses FBR nationally
};

/**
 * Returns the list of adapters that should be used for a given outlet/order.
 *
 * @param province           - outlet.province value
 * @param enabledFlags       - set of feature flags that are currently ON for this tenant
 * @param authorityOverride  - optional explicit list from outlet_tax_authorities
 */
export function resolveAdapters(
  province: string,
  enabledFlags: Set<string>,
  authorityOverride?: AuthorityCode[]
): TaxAuthorityAdapter[] {
  const codes = authorityOverride ?? (PROVINCE_AUTHORITY_MAP[province] || ['FBR']);

  return codes
    .filter(code => {
      const flag = AUTHORITY_FLAG[code];
      // If none of the compliance flags are enabled, skip
      return flag ? enabledFlags.has(flag) : false;
    })
    .map(code => ALL_ADAPTERS[code])
    .filter(Boolean);
}

/** Returns true if ANY compliance flag is on for this tenant */
export function isComplianceEnabled(enabledFlags: Set<string>): boolean {
  return (
    enabledFlags.has('fbr_compliance')  ||
    enabledFlags.has('pra_compliance')  ||
    enabledFlags.has('srb_compliance')  ||
    enabledFlags.has('kpra_compliance') ||
    enabledFlags.has('bra_compliance')
  );
}
