/**
 * apps/superadmin-web/src/app/api/clients/[id]/flags/route.ts
 *
 * Superadmin API: per-client feature flag management.
 *
 * GET    /api/clients/:id/flags         - list all resolved flags for client
 * PATCH  /api/clients/:id/flags/:flag   - enable/disable a flag (compliance etc.)
 *
 * This is the ONLY endpoint that can toggle compliance flags (fbr_compliance, etc.).
 * The owning tenant can READ their flags via /api/v1/compliance/flags but cannot
 * change them without superadmin approval.
 */
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
const SUPERADMIN_SECRET = process.env.SUPERADMIN_API_SECRET;

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const cookie = cookies().get('superadmin_token')?.value;
  if (!cookie) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const res = await fetch(`${API_BASE}/api/superadmin/clients/${params.id}/flags`, {
    headers: {
      'Authorization':     `Bearer ${cookie}`,
      'X-Superadmin-Key':  SUPERADMIN_SECRET ?? '',
    },
  });
  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  const cookie = cookies().get('superadmin_token')?.value;
  if (!cookie) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const res = await fetch(`${API_BASE}/api/superadmin/clients/${params.id}/flags`, {
    method:  'PATCH',
    headers: {
      'Authorization':     `Bearer ${cookie}`,
      'X-Superadmin-Key':  SUPERADMIN_SECRET ?? '',
      'Content-Type':      'application/json',
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}
