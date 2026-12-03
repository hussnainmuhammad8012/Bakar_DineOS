/**
 * GET /api/outlets/picker
 * Returns the outlet list for the OutletPicker component.
 */
import { NextResponse, type NextRequest } from 'next/server';

export async function GET(req: NextRequest) {
  try {
    const cookie = req.headers.get('cookie') ?? '';
    const token = cookie.split(';').find((c) => c.trim().startsWith('access_token='))?.split('=').slice(1).join('=');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const apiBase = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
    const res = await fetch(`${apiBase}/api/v1/outlets?include_status=true`, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      next: { revalidate: 60 },
    });

    if (!res.ok) return NextResponse.json({ error: 'Failed to fetch outlets' }, { status: res.status });

    const data = await res.json();
    const outlets = (data.outlets ?? data ?? []).map((o: any) => ({
      id: o.id,
      name: o.name,
      brand_id: o.brand_id ?? o.tenant_id,
      brand_name: o.brand_name ?? o.brand?.name ?? 'Default Brand',
      is_online: o.is_online ?? o.status === 'online',
      active_orders: o.active_orders ?? o.active_order_count ?? 0,
    }));

    return NextResponse.json(outlets);
  } catch {
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
