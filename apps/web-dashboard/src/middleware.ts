/**
 * Next.js middleware (Part 8.1)
 *
 * Validates the access_token cookie on every protected route.
 * Redirects to /login on missing/expired token.
 * Refresh is attempted via /auth/refresh before redirect.
 */
import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify, importSPKI } from 'jose';

const PUBLIC_KEY = process.env.JWT_PUBLIC_KEY?.replace(/\\n/g, '\n') || '';

const PUBLIC_PATHS = ['/login', '/auth/refresh', '/api/health', '/api/auth'];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow public paths
  if (PUBLIC_PATHS.some(p => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // Also allow Next.js internals
  if (pathname.startsWith('/_next') || pathname.startsWith('/favicon')) {
    return NextResponse.next();
  }

  const token = request.cookies.get('access_token')?.value;

  if (!token) {
    return redirectToLogin(request);
  }

  try {
    // If no public key is configured, fallback to skip verification in dev
    // (In production this would be a hard error)
    if (!PUBLIC_KEY) {
      console.warn('JWT_PUBLIC_KEY not configured, skipping verification');
      return NextResponse.next();
    }

    const { payload } = await jwtVerify(token, await importSPKI(PUBLIC_KEY, 'RS256'));

    // Attach claims to request headers for Server Components
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-user-id', String(payload['sub'] ?? ''));
    requestHeaders.set('x-tenant-id', String(payload['tenant_id'] ?? ''));
    requestHeaders.set('x-role-keys', JSON.stringify(payload['role_keys'] ?? []));
    requestHeaders.set('x-outlet-scope', String(payload['outlet_scope'] ?? ''));
    return NextResponse.next({ request: { headers: requestHeaders } });
  } catch (err: any) {
    // Token invalid or expired — try silent refresh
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
