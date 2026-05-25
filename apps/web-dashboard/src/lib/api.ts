/**
 * Typed Dashboard API client.
 * Server Components should instantiate with the token from cookies.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:4000/api/v1';

export class DashboardApi {
  private token: string;

  constructor(token: string) {
    this.token = token;
  }

  private async request(method: string, path: string, body?: unknown, params?: Record<string, unknown>) {
    const url = new URL(path.replace(/^\/?/, '/'), API_BASE);
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
      });
    }
    const res = await fetch(url.toString(), {
      method,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.token}`,
      },
      body: body ? JSON.stringify(body) : null,
      next: { revalidate: 0 },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error?.message || err.error || res.statusText);
    }
    return res.json();
  }

  get(path: string, params?: Record<string, unknown>) { return this.request('GET', path, undefined, params); }
  post(path: string, body?: unknown) { return this.request('POST', path, body); }
  patch(path: string, body?: unknown) { return this.request('PATCH', path, body); }
  del(path: string) { return this.request('DELETE', path); }

  // ── Dashboard KPIs ──
  getDashboardKpis(scope: 'all' | 'outlet', outletId?: string) {
    return this.get('/dashboard/kpis', { scope, outlet_id: outletId });
  }

  // ── Outlets ──
  getOutlets() { return this.get('/outlets'); }
  getOutlet(id: string) { return this.get(`/outlets/${id}`); }

  // ── Orders ──
  getOrders(params?: Record<string, unknown>) { return this.get('/orders', params); }
  getOrder(id: string) { return this.get(`/orders/${id}`); }

  // ── Users / Staff ──
  getStaff(outletId?: string) { return this.get('/users', { outlet_id: outletId }); }

  // ── Finance ──
  getRevenueReport(start: string, end: string, scope: 'all' | 'outlet', outletId?: string) {
    return this.get('/finance/revenue', { start, end, scope, outlet_id: outletId });
  }
  getExpenseReport(start: string, end: string) {
    return this.get('/finance/expenses', { start, end });
  }
  getTaxReport(period: string) {
    return this.get('/finance/tax', { period });
  }

  // ── Inventory ──
  getInventory(outletId: string) {
    return this.get('/inventory/items', { outlet_id: outletId });
  }
  getAssignments(outletId: string) {
    return this.get('/inventory/assignments', { outlet_id: outletId });
  }
  getStockCounts(outletId: string) {
    return this.get('/inventory/stock-counts', { outlet_id: outletId });
  }
  getWasteLogs(outletId: string) {
    return this.get('/inventory/waste', { outlet_id: outletId });
  }

  // ── Audit ──
  getAuditEvents(params?: Record<string, unknown>) { return this.get('/compliance/audit', params); }

  // ── EOD ──
  getEodStatus(outletId: string) { return this.get('/eod/status', { outlet_id: outletId }); }
  triggerEod(outletId: string) { return this.post('/eod/run', { outlet_id: outletId }); }

  // ── Approvals ──
  getApprovalQueue() { return this.get('/manager/approval-queue'); }
  approveItem(itemId: string, action: 'approve' | 'reject', reason?: string) {
    return this.post(`/manager/approval-queue/${itemId}`, { action, reason });
  }
}
