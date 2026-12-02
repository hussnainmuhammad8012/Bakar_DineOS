import { describe, expect, it } from 'vitest';
import { isDashboardRouteAllowed } from './route-permissions.ts';

describe('dashboard route permissions', () => {
  it('allows permitted reads and rejects read-only roles from writes', () => {
    expect(isDashboardRouteAllowed(['accountant'], '/api/v1/reports/catalog', 'GET')).toBe(true);
    expect(isDashboardRouteAllowed(['accountant'], '/api/v1/menu/items', 'POST')).toBe(false);
  });

  it('allows finance roles to use tax APIs but not menu editing', () => {
    expect(isDashboardRouteAllowed(['accountant'], '/api/v1/tax', 'GET')).toBe(true);
    expect(isDashboardRouteAllowed(['accountant'], '/api/v1/tax/returns', 'POST')).toBe(true);
    expect(isDashboardRouteAllowed(['cashier'], '/api/v1/tax', 'GET')).toBe(false);
  });

  it('restricts destructive outlet and user operations to owners/admins', () => {
    expect(isDashboardRouteAllowed(['outlet_manager'], '/api/v1/outlets/branch-1', 'PATCH')).toBe(false);
    expect(isDashboardRouteAllowed(['outlet_manager'], '/api/v1/users/user-1', 'DELETE')).toBe(false);
    expect(isDashboardRouteAllowed(['admin'], '/api/v1/users/user-1', 'DELETE')).toBe(true);
  });

  it('keeps inventory work and assigned outlet visibility available to store keepers', () => {
    expect(isDashboardRouteAllowed(['store_keeper'], '/api/v1/inventory/items/item-1/receive', 'POST')).toBe(true);
    expect(isDashboardRouteAllowed(['store_keeper'], '/api/v1/outlets/status', 'GET')).toBe(true);
    expect(isDashboardRouteAllowed(['accountant'], '/api/v1/inventory/items/item-1/receive', 'POST')).toBe(false);
  });

  it('restricts pending void review and approval to managers', () => {
    expect(isDashboardRouteAllowed(['manager'], '/api/v1/orders/order-1', 'DELETE')).toBe(true);
    expect(isDashboardRouteAllowed(['cashier'], '/api/v1/orders/order-1', 'DELETE')).toBe(false);
    expect(isDashboardRouteAllowed(['cashier'], '/api/v1/orders/voids/pending-approval', 'GET')).toBe(false);
    expect(isDashboardRouteAllowed(['outlet_manager'], '/api/v1/orders/voids/pending-approval', 'GET')).toBe(true);
    expect(isDashboardRouteAllowed(['cashier'], '/api/v1/orders/voids/request-1/approve', 'POST')).toBe(false);
    expect(isDashboardRouteAllowed(['manager'], '/api/v1/orders/voids/request-1/approve', 'POST')).toBe(true);
  });

  it('keeps owner-only recipe administration out of manager APIs', () => {
    expect(isDashboardRouteAllowed(['owner'], '/api/v1/recipes', 'GET')).toBe(true);
    expect(isDashboardRouteAllowed(['outlet_manager'], '/api/v1/recipes', 'GET')).toBe(false);
  });

  it('keeps the incomplete elevation-token flow unavailable to dashboard clients', () => {
    expect(isDashboardRouteAllowed(['owner'], '/api/v1/elevation-tokens', 'POST')).toBe(false);
    expect(isDashboardRouteAllowed(['manager'], '/api/v1/elevation-tokens/active', 'GET')).toBe(false);
  });

  it('default-denies unclassified API routes for dashboard tokens', () => {
    expect(isDashboardRouteAllowed(['owner'], '/api/v1/unknown-admin-route', 'GET')).toBe(false);
    expect(isDashboardRouteAllowed(['cashier'], '/api/v1/unknown-admin-route', 'POST')).toBe(false);
  });

  it('does not impose dashboard policy on unrelated non-API routes', () => {
    expect(isDashboardRouteAllowed(['cashier'], '/health', 'GET')).toBe(true);
  });
});
