import { NextResponse } from 'next/server';

const API_BASE = (
  process.env.API_INTERNAL_URL ??
  process.env.API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  'http://127.0.0.1:4000'
).replace(/\/$/, '');

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const res = await fetch(`${API_BASE}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
    });

    const data = await res.json();

    if (!res.ok) {
      return NextResponse.json(
        { error: data.error ?? 'Login failed' },
        { status: res.status },
      );
    }

    if (!data.access_token || !data.refresh_token || !data.user) {
      return NextResponse.json(
        { error: 'Authentication service returned an invalid response.' },
        { status: 502 },
      );
    }

    // Access and refresh credentials are only delivered as HttpOnly cookies.
    // They are deliberately omitted from the JSON body.
    const response = NextResponse.json({ ok: true, user: data.user });
    const secure = process.env.NODE_ENV === 'production';

    response.cookies.set('access_token', data.access_token, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24,
      path: '/',
    });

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
