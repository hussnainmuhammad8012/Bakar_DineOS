/**
 * Drizzle ORM relations — plan Part 2 (Complete Database Schema)
 *
 * Defines all foreign-key relationships between tables for Drizzle's
 * relational query API (db.query.orders.findMany({ with: { items: true } })).
 *
 * These do NOT generate SQL constraints — FK constraints are in the migration SQL.
 * This file is purely for the TypeScript query builder.
 */
import { relations } from 'drizzle-orm';

// ── Super Admin ─────────────────────────────────────────────────────────────
import {
  superadminUsers, subscriptionPlans, featureFlags,
  platformInvoices, platformAuditLogs,
  supportTickets, supportTicketMessages,
  branchOnlineStatus, appVersions,
} from './super-admin.ts';

// ── Tenants ─────────────────────────────────────────────────────────────────
import {
  clients, clientSettings, clientFeatureOverrides,
  brands, brandSettings, outlets, outletOperatingHours, outletTaxProfiles,
  licenseKeys, devices, deviceHeartbeats, registers,
} from './tenants.ts';

// ── Business Day ────────────────────────────────────────────────────────────
import {
  businessDays, dailySettlements, dailyCashBooks, cashBookEntries,
} from './business-day.ts';

// ── Ownership ───────────────────────────────────────────────────────────────
import {
  owners, businessPartnerships, partners, partnerProfitReports,
  brandHq, franchiseOwners, franchiseAgreements,
  franchiseRoyaltyInvoices, hqVisibilityRules,
} from './ownership.ts';

// ── Users & RBAC ────────────────────────────────────────────────────────────
import {
  users, permissions, rolePermissionSets, userPermissionOverrides,
  userRoleAssignments, userLoginRestrictions, userShiftSessions,
  pinOverrideLogs, blockedUsersLog, staffAttendance,
} from './users-rbac.ts';

// ── Floor & Tables ──────────────────────────────────────────────────────────
import { tableSections, floorTables, tableReservations } from './floor-tables.ts';

// ── Menu ────────────────────────────────────────────────────────────────────
import {
  menuDepartments, menuCategories, menuItems, itemVariants,
  modifierGroups, modifiers, itemModifierGroups,
  productPlatformPrices, comboMeals, comboItems,
  outletMenuOverrides, itemAvailabilityToggles, menuVersions, pricingSchedules,
} from './menu.ts';

// ── Orders ──────────────────────────────────────────────────────────────────
import {
  orders, orderItems, orderItemModifiers, orderStatusHistory,
  holdOrders, orderDiscounts, auditLogs,
} from './orders.ts';

// ── Kitchen ─────────────────────────────────────────────────────────────────
import {
  kitchenStations, kitchenPrinters, kitchenTickets, kitchenTicketItems,
} from './kitchen.ts';

// ── Payments ────────────────────────────────────────────────────────────────
import {
  payments, cashDrawerSessions, cashDrawerEvents,
  expenses, expenseCategories, bankDeposits, creditNotes,
  fiscalInvoices, outletTaxAuthorities,
  pettyCash, pettyCashTransactions, dueOrders, corporateAccounts,
} from './payments-money.ts';

// ── Discounts & Voids ───────────────────────────────────────────────────────
import { discountRules, voids, refunds, saleReturns } from './discounts-voids.ts';

// ── Delivery ────────────────────────────────────────────────────────────────
import {
  deliveryZones, riders, dispatchers, deliveryOrders,
  thirdPartyPlatformConfigs, riderCodReconciliations,
} from './delivery.ts';

// ── Inventory ───────────────────────────────────────────────────────────────
import {
  inventoryItems,
  inventoryItemOutlets,
  inventoryBatches,
  inventoryMovements,
  recipes, recipeIngredients, suppliers, supplierStalls,
  purchaseOrders, purchaseOrderItems, vendorPayments,
  stockAdjustments, wasteLogs,
  stockIssues, stockIssueItems, stockReturns, stockReturnItems, rawMaterialSales,
} from './inventory.ts';

// ── Customer & Loyalty ──────────────────────────────────────────────────────
import {
  customers, loyaltyPrograms, loyaltyTiers, loyaltyTransactions,
  marketingCampaigns, dataDeletionRequests,
} from './customer-loyalty.ts';

// ── Sync ────────────────────────────────────────────────────────────────────
import { syncSessions, conflictLogs } from './sync-devices.ts';

// ── Notifications ───────────────────────────────────────────────────────────
import { notifications, notificationPreferences } from './notifications.ts';

// ── Reviews ─────────────────────────────────────────────────────────────────
import { reviewForms, reviewResponses } from './reviews.ts';

// ═══════════════════════════════════════════════════════════════════════════
// RELATIONS
// ═══════════════════════════════════════════════════════════════════════════

// ── clients ↔ children ──────────────────────────────────────────────────────
export const clientsRelations = relations(clients, ({ one, many }) => ({
  subscriptionPlan: one(subscriptionPlans, { fields: [clients.subscriptionPlanId], references: [subscriptionPlans.id] }),
  settings: one(clientSettings, { fields: [clients.id], references: [clientSettings.clientId] }),
  brands: many(brands),
  outlets: many(outlets),
  users: many(users),
  featureOverrides: many(clientFeatureOverrides),
  licenseKeys: many(licenseKeys),
  invoices: many(platformInvoices),
  supportTickets: many(supportTickets),
}));

export const clientSettingsRelations = relations(clientSettings, ({ one }) => ({
  client: one(clients, { fields: [clientSettings.clientId], references: [clients.id] }),
}));

export const clientFeatureOverridesRelations = relations(clientFeatureOverrides, ({ one }) => ({
  client: one(clients, { fields: [clientFeatureOverrides.clientId], references: [clients.id] }),
  feature: one(featureFlags, { fields: [clientFeatureOverrides.featureKey], references: [featureFlags.key] }),
}));

// ── brands ↔ children ───────────────────────────────────────────────────────
export const brandsRelations = relations(brands, ({ one, many }) => ({
  client: one(clients, { fields: [brands.tenantId], references: [clients.id] }),
  settings: one(brandSettings, { fields: [brands.id], references: [brandSettings.brandId] }),
  outlets: many(outlets),
}));

export const brandSettingsRelations = relations(brandSettings, ({ one }) => ({
  brand: one(brands, { fields: [brandSettings.brandId], references: [brands.id] }),
}));

// ── outlets ↔ children ──────────────────────────────────────────────────────
export const outletsRelations = relations(outlets, ({ one, many }) => ({
  client: one(clients, { fields: [outlets.tenantId], references: [clients.id] }),
  brand: one(brands, { fields: [outlets.brandId], references: [brands.id] }),
  operatingHours: many(outletOperatingHours),
  taxProfiles: many(outletTaxProfiles),
  devices: many(devices),
  registers: many(registers),
  businessDays: many(businessDays),
  sections: many(tableSections),
  tables: many(floorTables),
  kitchenStations: many(kitchenStations),
  orders: many(orders),
  onlineStatus: one(branchOnlineStatus, { fields: [outlets.id], references: [branchOnlineStatus.outletId] }),
}));

export const outletOperatingHoursRelations = relations(outletOperatingHours, ({ one }) => ({
  outlet: one(outlets, { fields: [outletOperatingHours.outletId], references: [outlets.id] }),
}));

export const outletTaxProfilesRelations = relations(outletTaxProfiles, ({ one }) => ({
  outlet: one(outlets, { fields: [outletTaxProfiles.outletId], references: [outlets.id] }),
}));

// ── license keys / devices ──────────────────────────────────────────────────
export const licenseKeysRelations = relations(licenseKeys, ({ one }) => ({
  client: one(clients, { fields: [licenseKeys.tenantId], references: [clients.id] }),
  outlet: one(outlets, { fields: [licenseKeys.outletId], references: [outlets.id] }),
}));

export const devicesRelations = relations(devices, ({ one, many }) => ({
  outlet: one(outlets, { fields: [devices.outletId], references: [outlets.id] }),
  licenseKey: one(licenseKeys, { fields: [devices.licenseKeyId], references: [licenseKeys.id] }),
  heartbeats: many(deviceHeartbeats),
  syncSessions: many(syncSessions),
}));

export const deviceHeartbeatsRelations = relations(deviceHeartbeats, ({ one }) => ({
  device: one(devices, { fields: [deviceHeartbeats.deviceId], references: [devices.id] }),
}));

export const registersRelations = relations(registers, ({ one }) => ({
  outlet: one(outlets, { fields: [registers.outletId], references: [outlets.id] }),
  device: one(devices, { fields: [registers.deviceId], references: [devices.id] }),
}));

// ── business days ───────────────────────────────────────────────────────────
export const businessDaysRelations = relations(businessDays, ({ one, many }) => ({
  outlet: one(outlets, { fields: [businessDays.outletId], references: [outlets.id] }),
  settlement: one(dailySettlements, { fields: [businessDays.id], references: [dailySettlements.businessDayId] }),
  cashBook: one(dailyCashBooks, { fields: [businessDays.id], references: [dailyCashBooks.businessDayId] }),
  cashBookEntries: many(cashBookEntries),
  orders: many(orders),
}));

export const dailySettlementsRelations = relations(dailySettlements, ({ one }) => ({
  businessDay: one(businessDays, { fields: [dailySettlements.businessDayId], references: [businessDays.id] }),
}));

export const dailyCashBooksRelations = relations(dailyCashBooks, ({ one }) => ({
  businessDay: one(businessDays, { fields: [dailyCashBooks.businessDayId], references: [businessDays.id] }),
}));

export const cashBookEntriesRelations = relations(cashBookEntries, ({ one }) => ({
  businessDay: one(businessDays, { fields: [cashBookEntries.businessDayId], references: [businessDays.id] }),
}));

// ── users ────────────────────────────────────────────────────────────────────
export const usersRelations = relations(users, ({ one, many }) => ({
  client: one(clients, { fields: [users.tenantId], references: [clients.id] }),
  roleAssignments: many(userRoleAssignments),
  permissionOverrides: many(userPermissionOverrides),
  loginRestrictions: many(userLoginRestrictions),
  shiftSessions: many(userShiftSessions),
  attendance: many(staffAttendance),
}));

export const userRoleAssignmentsRelations = relations(userRoleAssignments, ({ one }) => ({
  user: one(users, { fields: [userRoleAssignments.userId], references: [users.id] }),
}));

export const userShiftSessionsRelations = relations(userShiftSessions, ({ one }) => ({
  user: one(users, { fields: [userShiftSessions.userId], references: [users.id] }),
  outlet: one(outlets, { fields: [userShiftSessions.outletId], references: [outlets.id] }),
  device: one(devices, { fields: [userShiftSessions.deviceId], references: [devices.id] }),
}));

export const staffAttendanceRelations = relations(staffAttendance, ({ one }) => ({
  user: one(users, { fields: [staffAttendance.userId], references: [users.id] }),
  outlet: one(outlets, { fields: [staffAttendance.outletId], references: [outlets.id] }),
}));

// ── ownership ───────────────────────────────────────────────────────────────
export const ownersRelations = relations(owners, ({ one }) => ({
  client: one(clients, { fields: [owners.tenantId], references: [clients.id] }),
  user: one(users, { fields: [owners.userId], references: [users.id] }),
}));

export const partnersRelations = relations(partners, ({ one }) => ({
  partnership: one(businessPartnerships, { fields: [partners.partnershipId], references: [businessPartnerships.id] }),
  user: one(users, { fields: [partners.userId], references: [users.id] }),
}));

export const businessPartnershipsRelations = relations(businessPartnerships, ({ many }) => ({
  partners: many(partners),
  profitReports: many(partnerProfitReports),
}));

export const brandHqRelations = relations(brandHq, ({ one, many }) => ({
  brand: one(brands, { fields: [brandHq.brandId], references: [brands.id] }),
  franchiseOwners: many(franchiseOwners),
  visibilityRules: many(hqVisibilityRules),
}));

export const franchiseOwnersRelations = relations(franchiseOwners, ({ one, many }) => ({
  brandHq: one(brandHq, { fields: [franchiseOwners.brandHqId], references: [brandHq.id] }),
  user: one(users, { fields: [franchiseOwners.userId], references: [users.id] }),
  agreements: many(franchiseAgreements),
}));

export const franchiseAgreementsRelations = relations(franchiseAgreements, ({ one, many }) => ({
  franchiseOwner: one(franchiseOwners, { fields: [franchiseAgreements.franchiseOwnerId], references: [franchiseOwners.id] }),
  outlet: one(outlets, { fields: [franchiseAgreements.outletId], references: [outlets.id] }),
  royaltyInvoices: many(franchiseRoyaltyInvoices),
}));

// ── floor / tables ──────────────────────────────────────────────────────────
export const tableSectionsRelations = relations(tableSections, ({ one, many }) => ({
  outlet: one(outlets, { fields: [tableSections.outletId], references: [outlets.id] }),
  tables: many(floorTables),
}));

export const floorTablesRelations = relations(floorTables, ({ one, many }) => ({
  outlet: one(outlets, { fields: [floorTables.outletId], references: [outlets.id] }),
  section: one(tableSections, { fields: [floorTables.sectionId], references: [tableSections.id] }),
  reservations: many(tableReservations),
}));

export const tableReservationsRelations = relations(tableReservations, ({ one }) => ({
  table: one(floorTables, { fields: [tableReservations.tableId], references: [floorTables.id] }),
}));

// ── menu ────────────────────────────────────────────────────────────────────
export const menuDepartmentsRelations = relations(menuDepartments, ({ many }) => ({
  categories: many(menuCategories),
}));

export const menuCategoriesRelations = relations(menuCategories, ({ one, many }) => ({
  department: one(menuDepartments, { fields: [menuCategories.departmentId], references: [menuDepartments.id] }),
  items: many(menuItems),
}));

export const menuItemsRelations = relations(menuItems, ({ one, many }) => ({
  category: one(menuCategories, { fields: [menuItems.categoryId], references: [menuCategories.id] }),
  variants: many(itemVariants),
  modifierGroups: many(itemModifierGroups),
  platformPrices: many(productPlatformPrices),
  recipes: many(recipes),
}));

export const itemVariantsRelations = relations(itemVariants, ({ one }) => ({
  menuItem: one(menuItems, { fields: [itemVariants.menuItemId], references: [menuItems.id] }),
}));

export const modifierGroupsRelations = relations(modifierGroups, ({ many }) => ({
  modifiers: many(modifiers),
  itemLinks: many(itemModifierGroups),
}));

export const modifiersRelations = relations(modifiers, ({ one }) => ({
  group: one(modifierGroups, { fields: [modifiers.groupId], references: [modifierGroups.id] }),
}));

export const itemModifierGroupsRelations = relations(itemModifierGroups, ({ one }) => ({
  menuItem: one(menuItems, { fields: [itemModifierGroups.menuItemId], references: [menuItems.id] }),
  modifierGroup: one(modifierGroups, { fields: [itemModifierGroups.modifierGroupId], references: [modifierGroups.id] }),
}));

export const comboMealsRelations = relations(comboMeals, ({ many }) => ({
  items: many(comboItems),
}));

export const comboItemsRelations = relations(comboItems, ({ one }) => ({
  combo: one(comboMeals, { fields: [comboItems.comboId], references: [comboMeals.id] }),
  menuItem: one(menuItems, { fields: [comboItems.menuItemId], references: [menuItems.id] }),
}));

// ── orders ───────────────────────────────────────────────────────────────────
export const ordersRelations = relations(orders, ({ one, many }) => ({
  outlet: one(outlets, { fields: [orders.outletId], references: [outlets.id] }),
  businessDay: one(businessDays, { fields: [orders.businessDayId], references: [businessDays.id] }),
  register: one(registers, { fields: [orders.registerId], references: [registers.id] }),
  table: one(floorTables, { fields: [orders.tableId], references: [floorTables.id] }),
  waiter: one(users, { fields: [orders.waiterUserId], references: [users.id], relationName: 'orderWaiter' }),
  cashier: one(users, { fields: [orders.cashierUserId], references: [users.id], relationName: 'orderCashier' }),
  customer: one(customers, { fields: [orders.customerId], references: [customers.id] }),
  menuVersion: one(menuVersions, { fields: [orders.menuVersionId], references: [menuVersions.id] }),
  items: many(orderItems),
  payments: many(payments),
  statusHistory: many(orderStatusHistory),
  discounts: many(orderDiscounts),
  kitchenTickets: many(kitchenTickets),
  fiscalInvoice: one(fiscalInvoices, { fields: [orders.id], references: [fiscalInvoices.orderId] }),
}));

export const orderItemsRelations = relations(orderItems, ({ one, many }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
  menuItem: one(menuItems, { fields: [orderItems.menuItemId], references: [menuItems.id] }),
  variant: one(itemVariants, { fields: [orderItems.variantId], references: [itemVariants.id] }),
  modifiers: many(orderItemModifiers),
}));

export const orderItemModifiersRelations = relations(orderItemModifiers, ({ one }) => ({
  orderItem: one(orderItems, { fields: [orderItemModifiers.orderItemId], references: [orderItems.id] }),
  modifier: one(modifiers, { fields: [orderItemModifiers.modifierId], references: [modifiers.id] }),
}));

export const orderStatusHistoryRelations = relations(orderStatusHistory, ({ one }) => ({
  order: one(orders, { fields: [orderStatusHistory.orderId], references: [orders.id] }),
}));

// ── kitchen ─────────────────────────────────────────────────────────────────
export const kitchenStationsRelations = relations(kitchenStations, ({ one, many }) => ({
  outlet: one(outlets, { fields: [kitchenStations.outletId], references: [outlets.id] }),
  tickets: many(kitchenTickets),
  printers: many(kitchenPrinters),
}));

export const kitchenTicketsRelations = relations(kitchenTickets, ({ one, many }) => ({
  order: one(orders, { fields: [kitchenTickets.orderId], references: [orders.id] }),
  station: one(kitchenStations, { fields: [kitchenTickets.stationId], references: [kitchenStations.id] }),
  items: many(kitchenTicketItems),
}));

export const kitchenTicketItemsRelations = relations(kitchenTicketItems, ({ one }) => ({
  ticket: one(kitchenTickets, { fields: [kitchenTicketItems.ticketId], references: [kitchenTickets.id] }),
  orderItem: one(orderItems, { fields: [kitchenTicketItems.orderItemId], references: [orderItems.id] }),
}));

// ── payments ────────────────────────────────────────────────────────────────
export const paymentsRelations = relations(payments, ({ one }) => ({
  order: one(orders, { fields: [payments.orderId], references: [orders.id] }),
  cashDrawerSession: one(cashDrawerSessions, { fields: [payments.cashDrawerSessionId], references: [cashDrawerSessions.id] }),
}));

export const cashDrawerSessionsRelations = relations(cashDrawerSessions, ({ one, many }) => ({
  outlet: one(outlets, { fields: [cashDrawerSessions.outletId], references: [outlets.id] }),
  businessDay: one(businessDays, { fields: [cashDrawerSessions.businessDayId], references: [businessDays.id] }),
  events: many(cashDrawerEvents),
}));

export const cashDrawerEventsRelations = relations(cashDrawerEvents, ({ one }) => ({
  session: one(cashDrawerSessions, { fields: [cashDrawerEvents.sessionId], references: [cashDrawerSessions.id] }),
}));

// ── delivery ────────────────────────────────────────────────────────────────
export const deliveryOrdersRelations = relations(deliveryOrders, ({ one }) => ({
  order: one(orders, { fields: [deliveryOrders.orderId], references: [orders.id] }),
  rider: one(riders, { fields: [deliveryOrders.riderId], references: [riders.id] }),
  zone: one(deliveryZones, { fields: [deliveryOrders.zoneId], references: [deliveryZones.id] }),
}));

export const ridersRelations = relations(riders, ({ many }) => ({
  deliveryOrders: many(deliveryOrders),
  codReconciliations: many(riderCodReconciliations),
}));

// ── inventory ───────────────────────────────────────────────────────────────
export const inventoryItemsRelations = relations(inventoryItems, ({ one, many }) => ({
  supplier: one(suppliers, { fields: [inventoryItems.supplierId], references: [suppliers.id] }),
  outletBalances: many(inventoryItemOutlets),
  batches: many(inventoryBatches),
  movements: many(inventoryMovements),
}));

export const inventoryItemOutletsRelations = relations(inventoryItemOutlets, ({ one }) => ({
  inventoryItem: one(inventoryItems, {
    fields: [inventoryItemOutlets.inventoryItemId],
    references: [inventoryItems.id],
  }),
}));

export const recipesRelations = relations(recipes, ({ one, many }) => ({
  menuItem: one(menuItems, { fields: [recipes.menuItemId], references: [menuItems.id] }),
  ingredients: many(recipeIngredients),
}));

export const recipeIngredientsRelations = relations(recipeIngredients, ({ one }) => ({
  recipe: one(recipes, { fields: [recipeIngredients.recipeId], references: [recipes.id] }),
  inventoryItem: one(inventoryItems, { fields: [recipeIngredients.inventoryItemId], references: [inventoryItems.id] }),
}));

export const suppliersRelations = relations(suppliers, ({ many }) => ({
  stalls: many(supplierStalls),
  purchaseOrders: many(purchaseOrders),
}));

export const purchaseOrdersRelations = relations(purchaseOrders, ({ one, many }) => ({
  supplier: one(suppliers, { fields: [purchaseOrders.supplierId], references: [suppliers.id] }),
  items: many(purchaseOrderItems),
}));

export const purchaseOrderItemsRelations = relations(purchaseOrderItems, ({ one }) => ({
  purchaseOrder: one(purchaseOrders, { fields: [purchaseOrderItems.purchaseOrderId], references: [purchaseOrders.id] }),
  inventoryItem: one(inventoryItems, { fields: [purchaseOrderItems.inventoryItemId], references: [inventoryItems.id] }),
}));

// ── customers / loyalty ─────────────────────────────────────────────────────
export const customersRelations = relations(customers, ({ many }) => ({
  orders: many(orders),
  loyaltyTransactions: many(loyaltyTransactions),
}));

export const loyaltyProgramsRelations = relations(loyaltyPrograms, ({ many }) => ({
  tiers: many(loyaltyTiers),
  transactions: many(loyaltyTransactions),
}));

export const loyaltyTiersRelations = relations(loyaltyTiers, ({ one }) => ({
  program: one(loyaltyPrograms, { fields: [loyaltyTiers.programId], references: [loyaltyPrograms.id] }),
}));

export const loyaltyTransactionsRelations = relations(loyaltyTransactions, ({ one }) => ({
  customer: one(customers, { fields: [loyaltyTransactions.customerId], references: [customers.id] }),
  program: one(loyaltyPrograms, { fields: [loyaltyTransactions.programId], references: [loyaltyPrograms.id] }),
}));

// ── sync ────────────────────────────────────────────────────────────────────
export const syncSessionsRelations = relations(syncSessions, ({ one, many }) => ({
  device: one(devices, { fields: [syncSessions.deviceId], references: [devices.id] }),
  conflicts: many(conflictLogs),
}));

export const conflictLogsRelations = relations(conflictLogs, ({ one }) => ({
  syncSession: one(syncSessions, { fields: [conflictLogs.syncSessionId], references: [syncSessions.id] }),
}));

// ── support tickets ─────────────────────────────────────────────────────────
export const supportTicketsRelations = relations(supportTickets, ({ one, many }) => ({
  client: one(clients, { fields: [supportTickets.clientId], references: [clients.id] }),
  assignedTo: one(superadminUsers, { fields: [supportTickets.assignedToSuperadminId], references: [superadminUsers.id] }),
  messages: many(supportTicketMessages),
}));

export const supportTicketMessagesRelations = relations(supportTicketMessages, ({ one }) => ({
  ticket: one(supportTickets, { fields: [supportTicketMessages.ticketId], references: [supportTickets.id] }),
}));

// ── platform invoices ───────────────────────────────────────────────────────
export const platformInvoicesRelations = relations(platformInvoices, ({ one }) => ({
  client: one(clients, { fields: [platformInvoices.clientId], references: [clients.id] }),
}));

// ── reviews ─────────────────────────────────────────────────────────────────
export const reviewResponsesRelations = relations(reviewResponses, ({ one }) => ({
  form: one(reviewForms, { fields: [reviewResponses.formId], references: [reviewForms.id] }),
  customer: one(customers, { fields: [reviewResponses.customerId], references: [customers.id] }),
}));

// ── notifications ───────────────────────────────────────────────────────────
export const notificationsRelations = relations(notifications, ({ one }) => ({
  recipient: one(users, { fields: [notifications.recipientUserId], references: [users.id] }),
}));

export const notificationPreferencesRelations = relations(notificationPreferences, ({ one }) => ({
  user: one(users, { fields: [notificationPreferences.userId], references: [users.id] }),
}));
