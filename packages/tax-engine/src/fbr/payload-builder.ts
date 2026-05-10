/**
 * packages/tax-engine/src/fbr/payload-builder.ts
 *
 * Builds the FBR POS Integration v3 invoice payload from a PaidOrder.
 * Part 10.1 — mapping rules.
 */
import type { PaidOrder } from '../types.ts';

const DEFAULT_HS_CODE = '2106.9090'; // Prepared food

interface FbrItem {
  hsCode:                           string;
  productDescription:               string;
  rate:                             string;
  uoM:                              string;
  quantity:                         number;
  totalValues:                      number;
  valueSalesExcludingST:            number;
  fixedNotifiedValueOrRetailPrice:  number;
  salesTaxApplicable:               number;
  salesTaxWithheldAtSource:         number;
  extraTax:                         number;
  furtherTax:                       number;
  sroScheduleNo:                    string;
  fedPayable:                       number;
  discount:                         number;
  saleType:                         string;
  sroItemSerialNo:                  string;
}

export interface FbrInvoicePayload {
  invoiceType:            string;
  invoiceDate:            string;
  sellerNTNCNIC:          string;
  sellerBusinessName:     string;
  sellerProvince:         string;
  sellerAddress:          string;
  buyerNTNCNIC?:          string;
  buyerBusinessName?:     string;
  buyerProvince?:         string;
  buyerAddress?:          string;
  buyerRegistrationType:  'Registered' | 'Unregistered';
  invoiceRefNo:           string;
  items:                  FbrItem[];
}

export function buildFbrPayload(order: PaidOrder): FbrInvoicePayload {
  const items: FbrItem[] = order.items.map(item => {
    const excl = item.unit_price_pkr * item.qty - item.line_discount_pkr;
    const tax  = excl * (item.gst_pct / 100);
    const incl = excl + tax + item.service_charge_pkr;

    return {
      hsCode:                          item.fbr_hs_code ?? DEFAULT_HS_CODE,
      productDescription:              item.menu_item_name,
      rate:                            `${item.gst_pct}%`,
      uoM:                             'Numbers, pieces, units',
      quantity:                        item.qty,
      totalValues:                     round2(incl),
      valueSalesExcludingST:           round2(excl),
      fixedNotifiedValueOrRetailPrice: round2(item.unit_price_pkr),
      salesTaxApplicable:              round2(tax),
      salesTaxWithheldAtSource:        0,
      extraTax:                        0,
      furtherTax:                      0,
      sroScheduleNo:                   '',
      fedPayable:                      0,
      discount:                        round2(item.line_discount_pkr),
      saleType:                        'Services rendered or provided',
      sroItemSerialNo:                 '',
    };
  });

  const payload: FbrInvoicePayload = {
    invoiceType:           order.invoice_type,
    invoiceDate:           order.created_at_pkt,
    sellerNTNCNIC:         order.seller_ntn,
    sellerBusinessName:    order.seller_name,
    sellerProvince:        order.outlet_province,
    sellerAddress:         order.seller_address,
    buyerRegistrationType: order.buyer_ntn ? 'Registered' : 'Unregistered',
    invoiceRefNo:          order.plt_ref_no,
    items,
  };

  if (order.buyer_ntn)      payload.buyerNTNCNIC      = order.buyer_ntn;
  if (order.buyer_name)     payload.buyerBusinessName  = order.buyer_name;
  if (order.buyer_address)  payload.buyerAddress       = order.buyer_address;
  if (order.buyer_province) payload.buyerProvince      = order.buyer_province;

  return payload;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
