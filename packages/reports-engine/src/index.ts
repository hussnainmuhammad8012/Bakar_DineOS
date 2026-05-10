export * from './types.ts';
export * from './helpers.ts';
import type { Report } from './types.ts';

import { salesSummary } from './sales/summary.ts';
import { salesItemized } from './sales/itemized.ts';
import { salesCategoryPerformance } from './sales/category-performance.ts';
import { salesDateWiseSummary } from './sales/date-wise-summary.ts';
import { salesDepartmentSummary } from './sales/department-summary.ts';
import { salesHourly, salesHourlyTrends } from './sales/hourly.ts';
import { salesHourlyByCategory, salesHourlyByItem } from './sales/hourly-advanced.ts';
import { salesOrderTypeWise, salesMultiOutletComparison } from './sales/advanced.ts';
import { ordersAllBills, ordersDateSale } from './orders/invoices.ts';
import { ordersCashierWise } from './orders/performance.ts';
import { financeDailyCashBook } from './finance/daily-cash-book.ts';
import { inventoryProductCost } from './inventory/product-cost.ts';
import { salesHourlyTracking } from './sales/hourly-tracking.ts';
import { salesDayWiseItemMatrix } from './sales/day-wise-item-matrix.ts';
import { ordersRegisterSummary } from './orders/register-summary.ts';
import { ordersRegisters } from './orders/registers.ts';
import { ordersCustomerWise } from './orders/customer-wise.ts';
import { ordersCustomerWiseSummary } from './orders/customer-wise-summary.ts';
import { ordersWaiterWiseProduct } from './orders/waiter-wise-product.ts';
import { variantsWise } from './variants/wise.ts';
import { variantsWiseSummary } from './variants/wise-summary.ts';
import { variantsOrderTypeWise } from './variants/order-type-wise.ts';
import { itemsProductWise } from './items/product-wise.ts';
import { itemsDayWiseProductSale } from './items/day-wise-product-sale.ts';
import { financeCashReport } from './finance/cash-report.ts';
import { financeDailySettlement } from './finance/daily-settlement.ts';
import { financeDiscount } from './finance/discount.ts';
import { financeDiscountedOrders } from './finance/discounted-orders.ts';
import { financeVoidRefund } from './finance/void-refund.ts';
import { financeSaleReturn } from './finance/sale-return.ts';
import { financeServiceCharges } from './finance/service-charges.ts';
import { financeExpenses } from './finance/expenses.ts';
import { financeBankDeposits } from './finance/bank-deposits.ts';
import { financePartnerProfit } from './finance/partner-profit.ts';
import { financeFranchiseRoyalty } from './finance/franchise-royalty.ts';
import { dueCareOfWise } from './due/care-of-wise.ts';
import { dueCustomerWise } from './due/customer-wise.ts';
import { dueStaffWise } from './due/staff-wise.ts';
import { dueOrderTypeWise } from './due/order-type-wise.ts';
import { duePaid } from './due/paid.ts';
import { inventoryStock } from './inventory/stock.ts';
import { inventoryStockIssue } from './inventory/stock-issue.ts';
import { inventoryItemConsume } from './inventory/item-consume.ts';
import { inventoryProductCostResult } from './inventory/product-cost-result.ts';
import { inventoryWasteLog } from './inventory/waste-log.ts';
import { inventoryVendorLedger } from './inventory/vendor-ledger.ts';
import { inventoryPurchaseDetail } from './inventory/purchase-detail.ts';
import { inventoryRawMaterialSale } from './inventory/raw-material-sale.ts';
import { deliveryPerformance } from './delivery/performance.ts';
import { deliveryRiderPerformance } from './delivery/rider-performance.ts';
import { loyaltyCustomer } from './loyalty/customer.ts';
import { loyaltyCampaignRedemption } from './loyalty/campaign-redemption.ts';
import { reviewsSummary } from './reviews/summary.ts';
import { reviewsOrderWise } from './reviews/order-wise.ts';
import { reviewsItemWise } from './reviews/item-wise.ts';
import { reviewsQuestionWise } from './reviews/question-wise.ts';
import { complianceFbr } from './compliance/fbr.ts';
import { complianceTax } from './compliance/tax.ts';
import { complianceAuditLog } from './compliance/audit-log.ts';
import { complianceGap } from './compliance/gap.ts';
import { cancelledMadeUnmade } from './cancelled/made-unmade.ts';
import { cancelledItems } from './cancelled/items.ts';
import { salesProductMix } from './sales/product-mix.ts';
import { operationsVcr } from './operations/void-cancel-refund.ts';
import { financePaymentTender } from './finance/payment-tender.ts';
import { inventoryValuation } from './inventory/valuation.ts';
import { inventoryStockMovement } from './inventory/stock-movement.ts';
import { inventoryInTransit } from './inventory/in-transit.ts';
import { financeDrawerMovement } from './finance/drawer-movement.ts';
import { financeZReportHistory } from './finance/z-report-history.ts';
import { operationsItem86History } from './operations/item-86-history.ts';
import { aggregatorReconciliationReport } from './aggregator/reconciliation-report.ts';
import { operationsCrossTenderRefund } from './operations/cross-tender-refund.ts';
import { syncVersionConflictLog } from './sync/version-conflict-log.ts';
import { operationsManagerOverride } from './operations/manager-override.ts';
import { operationsDiscount } from './operations/discount.ts';

export const ReportRegistry: Record<string, Report<any, any>> = {
  [salesSummary.key]: salesSummary,
  [salesItemized.key]: salesItemized,
  [salesCategoryPerformance.key]: salesCategoryPerformance,
  [salesDateWiseSummary.key]: salesDateWiseSummary,
  [salesDepartmentSummary.key]: salesDepartmentSummary,
  [salesHourly.key]: salesHourly,
  [salesHourlyTrends.key]: salesHourlyTrends,
  [salesHourlyByCategory.key]: salesHourlyByCategory,
  [salesHourlyByItem.key]: salesHourlyByItem,
  [salesOrderTypeWise.key]: salesOrderTypeWise,
  [salesMultiOutletComparison.key]: salesMultiOutletComparison,
  [ordersAllBills.key]: ordersAllBills,
  [ordersDateSale.key]: ordersDateSale,
  [ordersCashierWise.key]: ordersCashierWise,
  [financeDailyCashBook.key]: financeDailyCashBook,
  [inventoryProductCost.key]: inventoryProductCost,
  [salesHourlyTracking.key]: salesHourlyTracking,
  [salesDayWiseItemMatrix.key]: salesDayWiseItemMatrix,
  [ordersRegisterSummary.key]: ordersRegisterSummary,
  [ordersRegisters.key]: ordersRegisters,
  [ordersCustomerWise.key]: ordersCustomerWise,
  [ordersCustomerWiseSummary.key]: ordersCustomerWiseSummary,
  [ordersWaiterWiseProduct.key]: ordersWaiterWiseProduct,
  [variantsWise.key]: variantsWise,
  [variantsWiseSummary.key]: variantsWiseSummary,
  [variantsOrderTypeWise.key]: variantsOrderTypeWise,
  [itemsProductWise.key]: itemsProductWise,
  [itemsDayWiseProductSale.key]: itemsDayWiseProductSale,
  [financeCashReport.key]: financeCashReport,
  [financeDailySettlement.key]: financeDailySettlement,
  [financeDiscount.key]: financeDiscount,
  [financeDiscountedOrders.key]: financeDiscountedOrders,
  [financeVoidRefund.key]: financeVoidRefund,
  [financeSaleReturn.key]: financeSaleReturn,
  [financeServiceCharges.key]: financeServiceCharges,
  [financeExpenses.key]: financeExpenses,
  [financeBankDeposits.key]: financeBankDeposits,
  [financePartnerProfit.key]: financePartnerProfit,
  [financeFranchiseRoyalty.key]: financeFranchiseRoyalty,
  [dueCareOfWise.key]: dueCareOfWise,
  [dueCustomerWise.key]: dueCustomerWise,
  [dueStaffWise.key]: dueStaffWise,
  [dueOrderTypeWise.key]: dueOrderTypeWise,
  [duePaid.key]: duePaid,
  [inventoryStock.key]: inventoryStock,
  [inventoryStockIssue.key]: inventoryStockIssue,
  [inventoryItemConsume.key]: inventoryItemConsume,
  [inventoryProductCostResult.key]: inventoryProductCostResult,
  [inventoryWasteLog.key]: inventoryWasteLog,
  [inventoryVendorLedger.key]: inventoryVendorLedger,
  [inventoryPurchaseDetail.key]: inventoryPurchaseDetail,
  [inventoryRawMaterialSale.key]: inventoryRawMaterialSale,
  [deliveryPerformance.key]: deliveryPerformance,
  [deliveryRiderPerformance.key]: deliveryRiderPerformance,
  [loyaltyCustomer.key]: loyaltyCustomer,
  [loyaltyCampaignRedemption.key]: loyaltyCampaignRedemption,
  [reviewsSummary.key]: reviewsSummary,
  [reviewsOrderWise.key]: reviewsOrderWise,
  [reviewsItemWise.key]: reviewsItemWise,
  [reviewsQuestionWise.key]: reviewsQuestionWise,
  [complianceFbr.key]: complianceFbr,
  [complianceTax.key]: complianceTax,
  [complianceAuditLog.key]: complianceAuditLog,
  [complianceGap.key]: complianceGap,
  [cancelledMadeUnmade.key]: cancelledMadeUnmade,
  [cancelledItems.key]: cancelledItems,
  [salesProductMix.key]: salesProductMix,
  [operationsVcr.key]: operationsVcr,
  [financePaymentTender.key]: financePaymentTender,
  [inventoryValuation.key]: inventoryValuation,
  [inventoryStockMovement.key]: inventoryStockMovement,
  [inventoryInTransit.key]: inventoryInTransit,
  [financeDrawerMovement.key]: financeDrawerMovement,
  [financeZReportHistory.key]: financeZReportHistory,
  [operationsItem86History.key]: operationsItem86History,
  [aggregatorReconciliationReport.key]: aggregatorReconciliationReport,
  [operationsCrossTenderRefund.key]: operationsCrossTenderRefund,
  [syncVersionConflictLog.key]: syncVersionConflictLog,
  [operationsManagerOverride.key]: operationsManagerOverride,
  [operationsDiscount.key]: operationsDiscount,
};

export function getReport(key: string): Report<any, any> | undefined { return ReportRegistry[key]; }
export function getAllReports(): Report<any, any>[] { return Object.values(ReportRegistry); }
