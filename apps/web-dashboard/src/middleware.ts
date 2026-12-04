/**
 * Next.js edge middleware for the tenant web dashboard.
 *
 * Verifies dashboard-context JWTs before protected pages or API proxy routes
 * continue. Expired access tokens are refreshed server-side from the HttpOnly
 * refresh cookie so normal page navigation does not prematurely end a session.
 * Fastify independently verifies and authorizes every API request.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify, importSPKI, type JWTPayload } from 'jose';
import { canAccess } from '@/lib/rbac';

const DASHBOARD_PUBLIC_KEY =
  process.env.JWT_PUBLIC_KEY_DASHBOARD?.replace(/\\n/g, '\n') ?? '';
const DASHBOARD_SECRET =
  process.env.JWT_SECRET_DASHBOARD ?? process.env.JWT_SECRET ?? '';
const API_BASE = (
  process.env.API_INTERNAL_URL ??
  process.env.API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  'http://127.0.0.1:4000'
).replace(/\/$/, '');

const PUBLIC_PATHS = ['/login', '/forbidden', '/api/auth/', '/api/health'];

type RefreshedTokens = {
  accessToken: string;
  refreshToken: string;
};

async function verifyDashboardToken(token: string): Promise<JWTPayload> {
  const verificationKey = DASHBOARD_PUBLIC_KEY
    ? await importSPKI(DASHBOARD_PUBLIC_KEY, 'RS256')
    : new TextEncoder().encode(DASHBOARD_SECRET);

  const { payload } = await jwtVerify(token, verificationKey, {
    algorithms: [DASHBOARD_PUBLIC_KEY ? 'RS256' : 'HS256'],
    issuer: 'dine-os',
    audience: 'dashboard',
  });
  if (payload.token_type !== 'access' || typeof payload.jti !== 'string' || !payload.jti) {
    throw new Error('A valid dashboard access token is required.');
  }
  return payload;
}

async function refreshDashboardSession(
  request: NextRequest,
): Promise<RefreshedTokens | null> {
  const refreshToken = request.cookies.get('refresh_token')?.value;
  if (!refreshToken) return null;

  try {
    const response = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: 'no-store',
    });
    if (response.status === 401 || response.status === 403) return null;
    if (!response.ok) {
      throw new Error('Authentication service is temporarily unavailable.');
    }

    const data = await response.json();
    if (
      typeof data.access_token !== 'string' ||
      !data.access_token ||
      typeof data.refresh_token !== 'string' ||
      !data.refresh_token
    ) {
      throw new Error('Authentication service returned an invalid refresh response.');
    }

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
    };
  } catch (error) {
    // Preserve the distinction between invalid credentials (401/403) and
    // infrastructure failures. Callers must not redirect users to login just
    // because Redis, PostgreSQL, or the API is temporarily unavailable.
    throw error;
  }
}

function applyRefreshedCookies(
  response: NextResponse,
  tokens: RefreshedTokens | null,
): NextResponse {
  if (!tokens) return response;

  const secure = process.env.NODE_ENV === 'production';
  response.cookies.set('access_token', tokens.accessToken, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24,
    path: '/',
  });

  response.cookies.set('refresh_token', tokens.refreshToken, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30,
      path: '/',
  });
  return response;
}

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

  if (!DASHBOARD_PUBLIC_KEY && !DASHBOARD_SECRET) {
    return NextResponse.json(
      { error: 'Dashboard authentication is not configured.' },
      { status: 503 },
    );
  }

  const isApiRequest = pathname.startsWith('/api/');
  let accessToken = request.cookies.get('access_token')?.value ?? '';
  let refreshedTokens: RefreshedTokens | null = null;
  let payload: JWTPayload | null = null;

  if (accessToken) {
    try {
      payload = await verifyDashboardToken(accessToken);
    } catch {
      payload = null;
    }
  }

  // A valid refresh cookie can renew an expired/missing access token before
  // the request is redirected away from a protected page.
  if (!payload) {
    try {
      refreshedTokens = await refreshDashboardSession(request);
    } catch {
      return NextResponse.json(
        { error: 'Authentication service is temporarily unavailable.' },
        { status: 503 },
      );
    }
    if (!refreshedTokens) {
      const response = unauthorized(request);
      response.cookies.delete('access_token');
      response.cookies.delete('refresh_token');
      return response;
    }

    accessToken = refreshedTokens.accessToken;
    try {
      payload = await verifyDashboardToken(accessToken);
    } catch {
      const response = unauthorized(request);
      response.cookies.delete('access_token');
      response.cookies.delete('refresh_token');
      return response;
    }
  }

  const validOutletScope =
    payload.outlet_scope === 'all' ||
    (Array.isArray(payload.outlet_scope) &&
      payload.outlet_scope.every(
        (outletId) =>
          typeof outletId === 'string' &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(outletId),
      ));

  if (
    payload.ctx !== 'dashboard' ||
    typeof payload.sub !== 'string' ||
    !payload.sub ||
    typeof payload.tenant_id !== 'string' ||
    !payload.tenant_id ||
    !validOutletScope ||
    !Array.isArray(payload.role_keys) ||
    payload.role_keys.length === 0 ||
    !payload.role_keys.every((role) => typeof role === 'string')
  ) {
    const response = unauthorized(request);
    if (refreshedTokens) {
      response.cookies.delete('access_token');
      response.cookies.delete('refresh_token');
    }
    return response;
  }

  if (
    !isApiRequest &&
    pathname !== '/onboarding' &&
    !canAccess(payload.role_keys as string[], pathname)
  ) {
    const forbiddenUrl = request.nextUrl.clone();
    forbiddenUrl.pathname = '/forbidden';
    forbiddenUrl.search = '';
    return applyRefreshedCookies(
      NextResponse.redirect(forbiddenUrl),
      refreshedTokens,
    );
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
  requestHeaders.set('authorization', `Bearer ${accessToken}`);

  return applyRefreshedCookies(
    NextResponse.next({ request: { headers: requestHeaders } }),
    refreshedTokens,
  );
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
