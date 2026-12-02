import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

const API_BASE = (
  process.env.API_INTERNAL_URL ??
  process.env.API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  'http://127.0.0.1:4000'
).replace(/\/$/, '');

export async function POST() {
  const refreshToken = cookies().get('refresh_token')?.value;

  if (!refreshToken) {
    return NextResponse.json({ error: 'No refresh token' }, { status: 401 });
  }

  try {
    const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: 'no-store',
    });

    const data = await res.json();
    if (!res.ok || !data.access_token || !data.refresh_token) {
      const response = NextResponse.json(
        { error: 'Refresh failed' },
        { status: 401 },
      );
      response.cookies.delete('access_token');
      response.cookies.delete('refresh_token');
      return response;
    }

    const response = NextResponse.json({ ok: true });
    const secure = process.env.NODE_ENV === 'production';

    response.cookies.set('access_token', data.access_token, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24,
      path: '/',
    });

    // Refresh rotation is supported by the API response when enabled.
    if (data.refresh_token) {
      response.cookies.set('refresh_token', data.refresh_token, {
        httpOnly: true,
        secure,
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 30,
        path: '/',
      });
    }

    return response;
  } catch {
    return NextResponse.json(
      { error: 'Authentication service is unavailable.' },
      { status: 502 },
    );
  }
}
