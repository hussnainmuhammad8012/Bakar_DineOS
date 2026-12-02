/**
 * Next.js edge middleware for the tenant web dashboard.
 *
 * Verifies dashboard-context JWTs before protected pages or API proxy routes
 * continue. Page routes are checked against the dashboard RBAC map; API
 * requests are authenticated here and authorized again by the Fastify API.
 */
import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify, importSPKI } from 'jose';
import { canAccess } from '@/lib/rbac';

const DASHBOARD_PUBLIC_KEY =
  process.env.JWT_PUBLIC_KEY_DASHBOARD?.replace(/\\n/g, '\n') ??
  process.env.JWT_PUBLIC_KEY?.replace(/\\n/g, '\n') ??
  '';
const DASHBOARD_SECRET =
  process.env.JWT_SECRET_DASHBOARD ?? process.env.JWT_SECRET ?? '';

const PUBLIC_PATHS = ['/login', '/forbidden', '/api/auth/', '/api/health'];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    PUBLIC_PATHS.some((path) =>
      path.endsWith('/') ? pathname.startsWith(path) : pathname === path,
    ) ||
    pathname.startsWith('/_next/') ||
    pathname === '/favicon.ico'
  ) {
    return NextResponse.next();
  }

  const isApiRequest = pathname.startsWith('/api/');
  const token = request.cookies.get('access_token')?.value;
  if (!token) return unauthorized(request);

  if (!DASHBOARD_PUBLIC_KEY && !DASHBOARD_SECRET) {
    return NextResponse.json(
      { error: 'Dashboard authentication is not configured.' },
      { status: 503 },
    );
  }

  try {
    const verificationKey = DASHBOARD_PUBLIC_KEY
      ? await importSPKI(DASHBOARD_PUBLIC_KEY, 'RS256')
      : new TextEncoder().encode(DASHBOARD_SECRET);

    const { payload } = await jwtVerify(token, verificationKey, {
      algorithms: [DASHBOARD_PUBLIC_KEY ? 'RS256' : 'HS256'],
      issuer: 'dine-os',
      audience: 'dashboard',
    });

    if (
      payload.ctx !== 'dashboard' ||
      typeof payload.sub !== 'string' ||
      typeof payload.tenant_id !== 'string' ||
      !payload.tenant_id ||
      payload.outlet_scope === undefined ||
      !Array.isArray(payload.role_keys) ||
      !payload.role_keys.every((role) => typeof role === 'string')
    ) {
      return unauthorized(request);
    }

    // Enforce the page access map in middleware, not just in sidebar rendering.
    // API routes continue to Fastify, which performs its own JWT and tenant checks.
    if (
      !isApiRequest &&
      pathname !== '/onboarding' &&
      !canAccess(payload.role_keys as string[], pathname)
    ) {
      const forbiddenUrl = request.nextUrl.clone();
      forbiddenUrl.pathname = '/forbidden';
      forbiddenUrl.search = '';
      return NextResponse.redirect(forbiddenUrl);
    }

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-user-id', payload.sub);
    requestHeaders.set('x-tenant-id', payload.tenant_id);
    requestHeaders.set('x-role-keys', JSON.stringify(payload.role_keys));
    requestHeaders.set(
      'x-outlet-scope',
      typeof payload.outlet_scope === 'string'
        ? payload.outlet_scope
        : JSON.stringify(payload.outlet_scope),
    );
    requestHeaders.set('authorization', `Bearer ${token}`);

    return NextResponse.next({ request: { headers: requestHeaders } });
  } catch {
    return unauthorized(request);
  }
}

function unauthorized(request: NextRequest): NextResponse {
  if (request.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  const url = request.nextUrl.clone();
  url.pathname = '/login';
  url.searchParams.set('from', request.nextUrl.pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
