/**
 * packages/delivery/src/order-mapper.ts
 *
 * Maps 3rd-party webhook order payloads to our internal order structure.
 * Uses third_party_item_mappings to resolve external item IDs → our menu_items.
 * Plan 12.2 step 4: "Map line items via third_party_item_mappings"
 */
import type { Pool } from 'pg';
import type { ThirdPartyOrder, ThirdPartyOrderItem, ThirdPartyPlatform } from './types.ts';

export interface MappedItem {
  menu_item_id:  string;
  variant_id:    string | null;
  qty:           number;
  unit_price_pkr: number;
  external_name: string;         // kept for audit if mapping fails
  mapping_found: boolean;
}

export interface MappedOrder {
  outlet_id:          string;
  external_order_id:  string;
  external_ref_no:    string;
  platform:           ThirdPartyPlatform;
  order_type:         'aggregator';
  customer_name:      string;
  customer_phone:     string;
  delivery_address:   string;
  geo_lat?:           number | undefined;
  geo_lng?:           number | undefined;
  items:              MappedItem[];
  total_pkr:          number;
  cod_pkr:            number;
  commission_pct:     number | null;
  unmapped_items:     string[];  // external_item_ids with no mapping (alert to operator)
}

/**
 * Resolves external item IDs to our internal menu_item_id/variant_id pairs.
 * Items with no mapping are added to unmapped_items for operator notification.
 */
export async function mapThirdPartyOrder(
  pool: Pool,
  tenantId: string,
  outletId: string,
  platform: ThirdPartyPlatform,
  order: ThirdPartyOrder
): Promise<MappedOrder> {

  // Batch-fetch all mappings for this outlet+platform in one query
  const externalIds = order.items.map(i => i.external_item_id);
  const { rows: mappings } = await pool.query<{
    external_item_id:    string;
    external_variant_id: string | null;
    menu_item_id:        string;
    variant_id:          string | null;
  }>(`
    SELECT external_item_id, external_variant_id, menu_item_id, variant_id
    FROM third_party_item_mappings
    WHERE tenant_id = $1 AND outlet_id = $2 AND platform = $3
      AND external_item_id = ANY($4)
  `, [tenantId, outletId, platform, externalIds]);

  // Build a lookup map: `${external_item_id}::${external_variant_id ?? ''}` → mapping
  const lookupMap = new Map(
    mappings.map(m => [
      `${m.external_item_id}::${m.external_variant_id ?? ''}`,
      m,
    ])
  );

  const mappedItems: MappedItem[] = [];
  const unmapped: string[] = [];

  for (const item of order.items) {
    const key = `${item.external_item_id}::${item.external_variant_id ?? ''}`;
    const mapping = lookupMap.get(key);

    if (mapping) {
      mappedItems.push({
        menu_item_id:   mapping.menu_item_id,
        variant_id:     mapping.variant_id,
        qty:            item.qty,
        unit_price_pkr: item.unit_price,
        external_name:  item.name,
        mapping_found:  true,
      });
    } else {
      // No mapping: include with null IDs so order can still be created
      // but flagged for operator review
      unmapped.push(item.external_item_id);
      mappedItems.push({
        menu_item_id:   '',        // will be handled as unmapped in order creation
        variant_id:     null,
        qty:            item.qty,
        unit_price_pkr: item.unit_price,
        external_name:  item.name,
        mapping_found:  false,
      });
    }
  }

  return {
    outlet_id:         outletId,
    external_order_id: order.external_order_id,
    external_ref_no:   order.external_ref_no,
    platform,
    order_type:        'aggregator',
    customer_name:     order.customer_name,
    customer_phone:    order.customer_phone,
    delivery_address:  order.delivery_address,
    geo_lat:           order.geo_lat,
    geo_lng:           order.geo_lng,
    items:             mappedItems,
    total_pkr:         order.total,
    cod_pkr:           order.cod_amount,
    commission_pct:    order.commission_pct ?? null,
    unmapped_items:    unmapped,
  };
}
