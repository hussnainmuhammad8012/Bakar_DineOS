/**
 * Master schema index — re-exports every domain table for Drizzle ORM.
 * Import from '@pos/db/schema' or '@pos/db' to get all tables.
 */

export * from './super-admin.ts';
export * from './tenants.ts';
export * from './business-day.ts';
export * from './ownership.ts';
export * from './floor-tables.ts';
export * from './users-rbac.ts';
export * from './menu.ts';
export * from './orders.ts';
export * from './kitchen.ts';
export * from './payments-money.ts';
export * from './discounts-voids.ts';
export * from './delivery.ts';
export * from './inventory.ts';
export * from './transfers.ts';
export * from './stock-count.ts';
export * from './customer-loyalty.ts';
export * from './reviews.ts';
export * from './reporting.ts';
export * from './compliance.ts';
export * from './sync-devices.ts';
export * from './hardware.ts';
export * from './notifications.ts';
export * from './theme-config.ts';
export * from './cash-management.ts';
export * from './aggregator.ts';
export * from './operational-logs.ts';
export * from './relations.ts';
