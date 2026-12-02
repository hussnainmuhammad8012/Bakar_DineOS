import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

const API_BASE = (
  process.env.API_INTERNAL_URL ??
  process.env.API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  'http://127.0.0.1:4000'
).replace(/\\/$/, '');

export async function POST() {
  const cookieStore = cookies();
  const accessToken = cookieStore.get('access_token')?.value;
  const refreshToken = cookieStore.get('refresh_token')?.value;

  let serverRevocationConfirmed = true;
  try {
    if (accessToken || refreshToken) {
      const apiResponse = await fetch(`${API_BASE}/api/v1/auth/logout`, {
        method: 'POST',
        headers: {
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refresh_token: refreshToken }),
        cache: 'no-store',
      });
      serverRevocationConfirmed = apiResponse.ok;
    }
  } catch {
    // Local cookie cleanup must still happen if the API is temporarily down.
    serverRevocationConfirmed = false;
  }

  const response = NextResponse.json(
    {
      ok: serverRevocationConfirmed,
      serverRevocationConfirmed,
      ...(serverRevocationConfirmed
        ? {}
        : { error: 'Local session cleared, but server-side revocation could not be confirmed.' }),
    },
    { status: serverRevocationConfirmed ? 200 : 503 },
  );
  for (const name of ['access_token', 'refresh_token']) {
    response.cookies.set(name, '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 0,
      path: '/',
    });
  }
  return response;
}
