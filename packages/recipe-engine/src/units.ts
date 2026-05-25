/**
 * packages/recipe-engine/src/units.ts
 *
 * Unit conversion definitions for inventory deduction.
 * Part 11.2 - Unit conversion
 */

export const CONVERSIONS: Record<string, Record<string, number>> = {
  kg:    { g: 1000 },
  litre: { ml: 1000 },
  dozen: { pcs: 12 },
  g:     { kg: 0.001 },
  ml:    { litre: 0.001 },
  pcs:   { dozen: 1 / 12 }
};

function normalizeUnit(u: string): string {
  const lower = u.toLowerCase();
  if (lower === 'l') return 'litre';
  return lower;
}

/**
 * Normalizes a quantity to its base unit.
 * E.g., if a recipe specifies 1 kg, and base unit is g, returns 1000.
 */
export function convertUnit(
  qty: number,
  fromUnit: string,
  toUnit: string,
  customDensityGramsPerMl?: number,
  customConversions?: any,
  depth = 0
): number {
  if (depth > 3) {
    console.warn(`Circular or too deep unit conversion for fromUnit: ${fromUnit}, toUnit: ${toUnit}. Falling back.`);
    return qty;
  }

  const normFrom = normalizeUnit(fromUnit);
  const normTo = normalizeUnit(toUnit);

  if (normFrom === normTo) return qty;

  // 1. Check custom conversions dictionary (bespoke units e.g., slice, cup, tray, carton)
  const rule = customConversions?.conversions?.[normFrom];
  if (rule) {
    const intermediateQty = qty * Number(rule.ratio);
    return convertUnit(
      intermediateQty,
      rule.to_unit,
      normTo,
      customDensityGramsPerMl,
      customConversions,
      depth + 1
    );
  }

  // 2. Direct canonical conversion
  const canonicalMultiplier = CONVERSIONS[normFrom]?.[normTo];
  if (canonicalMultiplier) {
    return qty * canonicalMultiplier;
  }

  // 3. Handle density-based conversions (e.g. ml to g or g to ml)
  const density = customDensityGramsPerMl ? Number(customDensityGramsPerMl) : undefined;
  if (density) {
    if (normFrom === 'ml' && normTo === 'g') {
      return qty * density;
    }
    if (normFrom === 'g' && normTo === 'ml') {
      return qty / density;
    }
    
    // kg to ml
    if (normFrom === 'kg' && normTo === 'ml') {
       return (qty * 1000) / density;
    }
    // ml to kg
    if (normFrom === 'ml' && normTo === 'kg') {
      return (qty * density) / 1000;
    }
    // l to g
    if (normFrom === 'litre' && normTo === 'g') {
      return qty * 1000 * density;
    }
    // g to l
    if (normFrom === 'g' && normTo === 'litre') {
      return qty / (1000 * density);
    }
    // l to kg
    if (normFrom === 'litre' && normTo === 'kg') {
      return qty * density;
    }
    // kg to l
    if (normFrom === 'kg' && normTo === 'litre') {
      return qty / density;
    }
  }

  // Fallback if no conversion exists (in a strict system, this might throw an error)
  throw new Error(`Cannot convert from ${fromUnit} to ${toUnit}`);
}
