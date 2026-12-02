/**
 * Next.js edge middleware for the tenant web dashboard.
 *
 * The API supports either RS256 dashboard keys or an HS256 dashboard secret.
 * Mirror that contract here and fail closed when authentication is not
 * configured. The verified cookie is forwarded as a Bearer token to the
 * same-origin API rewrite; it is never trusted from client-supplied headers.
 */
import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify, importSPKI } from 'jose';

const DASHBOARD_PUBLIC_KEY =
  process.env.JWT_PUBLIC_KEY_DASHBOARD?.replace(/\\n/g, '\n') ??
  process.env.JWT_PUBLIC_KEY?.replace(/\\n/g, '\n') ??
  '';
const DASHBOARD_SECRET =
  process.env.JWT_SECRET_DASHBOARD ?? process.env.JWT_SECRET ?? '';

const PUBLIC_PATHS = ['/login', '/api/auth/', '/api/health'];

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

  const token = request.cookies.get('access_token')?.value;
  if (!token) return redirectToLogin(request);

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

    const { payload, protectedHeader } = await jwtVerify(
      token,
      verificationKey,
      {
        algorithms: [DASHBOARD_PUBLIC_KEY ? 'RS256' : 'HS256'],
        issuer: 'dine-os',
        audience: 'dashboard',
      },
    );

    if (
      payload.ctx !== 'dashboard' ||
      typeof payload.sub !== 'string' ||
      typeof payload.tenant_id !== 'string' ||
      !payload.tenant_id ||
      payload.outlet_scope === undefined ||
      !Array.isArray(payload.role_keys) ||
      !payload.role_keys.every((role) => typeof role === 'string')
    ) {
      return redirectToLogin(request);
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
    // The cookie is HttpOnly. The same-origin rewrite forwards this verified
    // credential to Fastify, whose own JWT middleware verifies it again.
    requestHeaders.set('authorization', `Bearer ${token}`);
    requestHeaders.set('x-auth-context', String(protectedHeader.alg));

    return NextResponse.next({ request: { headers: requestHeaders } });
  } catch {
    return redirectToLogin(request);
  }
}

function redirectToLogin(request: NextRequest): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = '/login';
  url.searchParams.set('from', request.nextUrl.pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
