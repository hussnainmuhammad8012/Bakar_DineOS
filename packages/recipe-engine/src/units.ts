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

/**
 * Normalizes a quantity to its base unit.
 * E.g., if a recipe specifies 1 kg, and base unit is g, returns 1000.
 */
export function convertUnit(
  qty: number,
  fromUnit: string,
  toUnit: string,
  customDensityGramsPerMl?: number
): number {
  if (fromUnit === toUnit) return qty;

  // Direct canonical conversion
  const canonicalMultiplier = CONVERSIONS[fromUnit]?.[toUnit];
  if (canonicalMultiplier) {
    return qty * canonicalMultiplier;
  }

  // Handle density-based conversions (e.g. ml to g or g to ml)
  if (customDensityGramsPerMl) {
    if (fromUnit === 'ml' && toUnit === 'g') {
      return qty * customDensityGramsPerMl;
    }
    if (fromUnit === 'g' && toUnit === 'ml') {
      return qty / customDensityGramsPerMl;
    }
    
    // kg to ml
    if (fromUnit === 'kg' && toUnit === 'ml') {
       return (qty * 1000) / customDensityGramsPerMl;
    }
    // ml to kg
    if (fromUnit === 'ml' && toUnit === 'kg') {
      return (qty * customDensityGramsPerMl) / 1000;
    }
  }

  // Fallback if no conversion exists (in a strict system, this might throw an error)
  throw new Error(`Cannot convert from ${fromUnit} to ${toUnit}`);
}
