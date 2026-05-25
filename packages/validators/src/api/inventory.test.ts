import { describe, it, expect } from 'vitest';
import {
  AssignInventorySchema,
  ReceiveStockSchema,
  RecordWasteSchema,
} from './inventory.ts';

describe('inventory validators', () => {
  it('validates assignment with opening stock', () => {
    const parsed = AssignInventorySchema.parse({
      outlet_id: '550e8400-e29b-41d4-a716-446655440000',
      inventory_item_id: '550e8400-e29b-41d4-a716-446655440001',
      opening_qty: 10,
      unit_cost: 50,
    });
    expect(parsed.opening_qty).toBe(10);
  });

  it('requires outlet on receive', () => {
    expect(() =>
      ReceiveStockSchema.parse({ qty: 5, unit_cost: 1 }),
    ).toThrow();
  });

  it('requires justification on waste', () => {
    expect(() =>
      RecordWasteSchema.parse({
        outlet_id: '550e8400-e29b-41d4-a716-446655440000',
        inventory_item_id: '550e8400-e29b-41d4-a716-446655440001',
        qty: 1,
        category: 'damage',
        reason: '',
      }),
    ).toThrow();
  });
});
