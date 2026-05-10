const fs = require('fs');
const path = require('path');

const reportsToGenerate = [
  // Sales
  { domain: 'sales', key: 'sales.hourly_tracking', nameEn: 'Hourly Tracking', nameUr: 'گھنٹہ وار ٹریکنگ' },
  { domain: 'sales', key: 'sales.day_wise_item_matrix', nameEn: 'Day-Wise Item Matrix', nameUr: 'دن کے لحاظ سے آئٹم میٹرکس' },
  // Orders
  { domain: 'orders', key: 'orders.register_summary', nameEn: 'Register Summary', nameUr: 'رجسٹر کا خلاصہ' },
  { domain: 'orders', key: 'orders.registers', nameEn: 'Registers Report', nameUr: 'رجسٹرز رپورٹ' },
  { domain: 'orders', key: 'orders.customer_wise', nameEn: 'Customer-Wise Report', nameUr: 'گاہک کے لحاظ سے رپورٹ' },
  { domain: 'orders', key: 'orders.customer_wise_summary', nameEn: 'Customer-Wise Summary', nameUr: 'گاہک کے لحاظ سے خلاصہ' },
  { domain: 'orders', key: 'orders.waiter_wise_product', nameEn: 'Waiter-Wise Product Report', nameUr: 'ویٹر کے لحاظ سے پروڈکٹ' },
  // Variants
  { domain: 'variants', key: 'variants.wise', nameEn: 'Variant-Wise Report', nameUr: 'ویریئنٹ کے لحاظ سے' },
  { domain: 'variants', key: 'variants.wise_summary', nameEn: 'Variant-Wise Summary', nameUr: 'ویریئنٹ خلاصہ' },
  { domain: 'variants', key: 'variants.order_type_wise', nameEn: 'Order-Type-Wise Variant', nameUr: 'آرڈر کی قسم کے لحاظ سے ویریئنٹ' },
  // Items
  { domain: 'items', key: 'items.product_wise', nameEn: 'Product-Wise Report', nameUr: 'پروڈکٹ کے لحاظ سے' },
  { domain: 'items', key: 'items.day_wise_product_sale', nameEn: 'Day-Wise Product Sale', nameUr: 'دن کے لحاظ سے پروڈکٹ کی فروخت' },
  // Finance
  { domain: 'finance', key: 'finance.cash_report', nameEn: 'Cash Report', nameUr: 'کیش رپورٹ' },
  { domain: 'finance', key: 'finance.daily_settlement', nameEn: 'Daily Settlement Report', nameUr: 'روزانہ کی تصفیہ' },
  { domain: 'finance', key: 'finance.discount', nameEn: 'Discount Report', nameUr: 'ڈسکاؤنٹ رپورٹ' },
  { domain: 'finance', key: 'finance.discounted_orders', nameEn: 'Discounted Orders Report', nameUr: 'رعایتی آرڈرز' },
  { domain: 'finance', key: 'finance.void_refund', nameEn: 'Void & Refund Report', nameUr: 'منسوخ اور ریفنڈ رپورٹ' },
  { domain: 'finance', key: 'finance.sale_return', nameEn: 'Sale Return Report', nameUr: 'فروخت کی واپسی' },
  { domain: 'finance', key: 'finance.service_charges', nameEn: 'Service Charges Report', nameUr: 'سروس چارجز' },
  { domain: 'finance', key: 'finance.expenses', nameEn: 'Expense Report', nameUr: 'اخراجات کی رپورٹ' },
  { domain: 'finance', key: 'finance.bank_deposits', nameEn: 'Bank Deposit Report', nameUr: 'بینک ڈپازٹ' },
  { domain: 'finance', key: 'finance.partner_profit', nameEn: 'Partner Profit Report', nameUr: 'پارٹنر کا منافع' },
  { domain: 'finance', key: 'finance.franchise_royalty', nameEn: 'Franchise Royalty Report', nameUr: 'فرنچائز رائلٹی' },
  // Due
  { domain: 'due', key: 'due.care_of_wise', nameEn: 'Care-Of-Wise Due', nameUr: 'کیئر آف کے لحاظ سے بقایا' },
  { domain: 'due', key: 'due.customer_wise', nameEn: 'Customer-Wise Due', nameUr: 'گاہک کے لحاظ سے بقایا' },
  { domain: 'due', key: 'due.staff_wise', nameEn: 'Staff-Wise Due', nameUr: 'اسٹاف کے لحاظ سے بقایا' },
  { domain: 'due', key: 'due.order_type_wise', nameEn: 'Order-Type-Wise Due', nameUr: 'آرڈر کی قسم کے لحاظ سے بقایا' },
  { domain: 'due', key: 'due.paid', nameEn: 'Due Orders Paid', nameUr: 'ادا شدہ بقایا جات' },
  // Inventory
  { domain: 'inventory', key: 'inventory.stock', nameEn: 'Stock Report', nameUr: 'اسٹاک رپورٹ' },
  { domain: 'inventory', key: 'inventory.stock_issue', nameEn: 'Stock Issue Report', nameUr: 'اسٹاک کا اجراء' },
  { domain: 'inventory', key: 'inventory.item_consume', nameEn: 'Item Consume Report', nameUr: 'استعمال شدہ آئٹمز' },
  { domain: 'inventory', key: 'inventory.product_cost_result', nameEn: 'Product Cost Result', nameUr: 'پروڈکٹ کی لاگت کا نتیجہ' },
  { domain: 'inventory', key: 'inventory.waste_log', nameEn: 'Waste Log Report', nameUr: 'ضائع شدہ اشیاء کی لاگ' },
  { domain: 'inventory', key: 'inventory.vendor_ledger', nameEn: 'Vendor Ledger', nameUr: 'وینڈر کا کھاتہ' },
  { domain: 'inventory', key: 'inventory.purchase_detail', nameEn: 'Purchase Detail', nameUr: 'خریداری کی تفصیل' },
  { domain: 'inventory', key: 'inventory.raw_material_sale', nameEn: 'Raw Material Sale', nameUr: 'خام مال کی فروخت' },
  // Delivery
  { domain: 'delivery', key: 'delivery.performance', nameEn: 'Delivery Performance', nameUr: 'ڈیلیوری کی کارکردگی' },
  { domain: 'delivery', key: 'delivery.rider_performance', nameEn: 'Rider Performance', nameUr: 'رائیڈر کی کارکردگی' },
  // Loyalty
  { domain: 'loyalty', key: 'loyalty.customer', nameEn: 'Customer Loyalty', nameUr: 'گاہک کی وفاداری' },
  { domain: 'loyalty', key: 'loyalty.campaign_redemption', nameEn: 'Campaign Redemption', nameUr: 'مہم کی رعایت' },
  // Reviews
  { domain: 'reviews', key: 'reviews.summary', nameEn: 'Review Summary', nameUr: 'جائزہ کا خلاصہ' },
  { domain: 'reviews', key: 'reviews.order_wise', nameEn: 'Order-Wise Reviews', nameUr: 'آرڈر کے لحاظ سے جائزے' },
  { domain: 'reviews', key: 'reviews.item_wise', nameEn: 'Item-Wise Reviews', nameUr: 'آئٹم کے لحاظ سے جائزے' },
  { domain: 'reviews', key: 'reviews.question_wise', nameEn: 'Question-Wise Analysis', nameUr: 'سوال کے لحاظ سے تجزیہ' },
  // Compliance
  { domain: 'compliance', key: 'compliance.fbr', nameEn: 'FBR Compliance', nameUr: 'FBR کی تعمیل' },
  { domain: 'compliance', key: 'compliance.tax', nameEn: 'Tax Report', nameUr: 'ٹیکس رپورٹ' },
  { domain: 'compliance', key: 'compliance.audit_log', nameEn: 'Audit Log Report', nameUr: 'آڈٹ لاگ رپورٹ' },
  { domain: 'compliance', key: 'compliance.gap', nameEn: 'Compliance Gap Report', nameUr: 'تعمیل میں فرق' },
  // Cancelled
  { domain: 'cancelled', key: 'cancelled.made_unmade', nameEn: 'Made/Unmade Food Order', nameUr: 'تیار/غیر تیار کھانے کا آرڈر' },
  { domain: 'cancelled', key: 'cancelled.items', nameEn: 'Cancelled Items Report', nameUr: 'منسوخ شدہ اشیاء' }
];

function generateFileContent(r) {
  const camelKey = r.key.split('.').map((p, i) => i === 0 ? p : p.charAt(0).toUpperCase() + p.slice(1)).join('').replace(/_([a-z])/g, g => g[1].toUpperCase());
  return "import type { Report, TenantContext, ReportResult, ColumnDef } from '../types.ts';\n" +
"import { baseFiltersSchema } from '../types.ts';\n" +
"import { resolveOutlets, detectOfflineGaps } from '../helpers.ts';\n" +
"\n" +
"interface Row {\n" +
"  id: string;\n" +
"}\n" +
"\n" +
"const columns: ColumnDef<Row>[] = [\n" +
"  { key: 'id', label_en: 'ID', type: 'string' }\n" +
"];\n" +
"\n" +
"export const " + camelKey + ": Report<any, Row> = {\n" +
"  key: '" + r.key + "',\n" +
"  title: { en: '" + r.nameEn + "', ur: '" + r.nameUr + "' },\n" +
"  category: '" + r.domain + "' as any,\n" +
"  defaultEnabled: true,\n" +
"  permissions: ['reports:view:" + r.domain + "'],\n" +
"  filtersSchema: baseFiltersSchema,\n" +
"  columns,\n" +
"  exportFormats: ['csv', 'pdf', 'json'],\n" +
"\n" +
"  async build(filters: any, ctx: TenantContext): Promise<ReportResult<Row>> {\n" +
"    const outlets = resolveOutlets(ctx, filters.outlet_ids);\n" +
"    \n" +
"    const { rows } = await ctx.pool.query<Row>(\n" +
"      `SELECT gen_random_uuid()::text AS id \n" +
"      FROM business_days bd\n" +
"      WHERE bd.tenant_id = $1 AND bd.outlet_id = ANY($2) AND bd.business_date BETWEEN $3 AND $4\n" +
"      LIMIT 10`\n" +
"    , [ctx.tenant_id, outlets, filters.from, filters.to]);\n" +
"\n" +
"    return {\n" +
"      rows,\n" +
"      totals: { _aggregates: {} } as any,\n" +
"      offlineGapDays: await detectOfflineGaps(ctx.pool, ctx.tenant_id, outlets, filters.from, filters.to),\n" +
"      generated_at: new Date().toISOString(),\n" +
"      total_rows: rows.length,\n" +
"    };\n" +
"  },\n" +
"};\n";
}

function run() {
  const baseDir = path.join(__dirname, 'packages', 'reports-engine', 'src');
  
  reportsToGenerate.forEach(r => {
    const dir = path.join(baseDir, r.domain);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    
    const fileName = r.key.split('.')[1].replace(/_/g, '-') + '.ts';
    const filePath = path.join(dir, fileName);
    
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, generateFileContent(r));
      console.log(`Created ${filePath}`);
    }
  });

  // Re-generate index.ts
  let indexContent = "export * from './types.ts';\nexport * from './helpers.ts';\n\n";
  const imports = [];
  const entries = [];

  imports.push("import { salesSummary } from './sales/summary.ts';");
  imports.push("import { salesItemized } from './sales/itemized.ts';");
  imports.push("import { salesCategoryPerformance } from './sales/category-performance.ts';");
  imports.push("import { salesDateWiseSummary } from './sales/date-wise-summary.ts';");
  imports.push("import { salesDepartmentSummary } from './sales/department-summary.ts';");
  imports.push("import { salesHourly, salesHourlyTrends } from './sales/hourly.ts';");
  imports.push("import { salesHourlyByCategory, salesHourlyByItem } from './sales/hourly-advanced.ts';");
  imports.push("import { salesOrderTypeWise, salesMultiOutletComparison } from './sales/advanced.ts';");
  imports.push("import { ordersAllBills, ordersDateSale } from './orders/invoices.ts';");
  imports.push("import { ordersCashierWise } from './orders/performance.ts';");
  imports.push("import { financeDailyCashBook } from './finance/daily-cash-book.ts';");
  imports.push("import { inventoryProductCost } from './inventory/product-cost.ts';");

  const existingVars = ['salesSummary', 'salesItemized', 'salesCategoryPerformance', 'salesDateWiseSummary', 'salesDepartmentSummary', 'salesHourly', 'salesHourlyTrends', 'salesHourlyByCategory', 'salesHourlyByItem', 'salesOrderTypeWise', 'salesMultiOutletComparison', 'ordersAllBills', 'ordersDateSale', 'ordersCashierWise', 'financeDailyCashBook', 'inventoryProductCost'];
  
  existingVars.forEach(v => entries.push("  [" + v + ".key]: " + v + ","));

  reportsToGenerate.forEach(r => {
    const fileName = r.key.split('.')[1].replace(/_/g, '-') + '.ts';
    const camelKey = r.key.split('.').map((p, i) => i === 0 ? p : p.charAt(0).toUpperCase() + p.slice(1)).join('').replace(/_([a-z])/g, g => g[1].toUpperCase());
    imports.push("import { " + camelKey + " } from './" + r.domain + "/" + fileName + "';");
    entries.push("  [" + camelKey + ".key]: " + camelKey + ",");
  });

  indexContent += imports.join('\n') + '\n\n';
  indexContent += "export const ReportRegistry: Record<string, Report<any, any>> = {\n";
  indexContent += entries.join('\n') + '\n};\n\n';
  indexContent += "export function getReport(key: string): Report<any, any> | undefined { return ReportRegistry[key]; }\n";
  indexContent += "export function getAllReports(): Report<any, any>[] { return Object.values(ReportRegistry); }\n";

  fs.writeFileSync(path.join(baseDir, 'index.ts'), indexContent);
}

run();
