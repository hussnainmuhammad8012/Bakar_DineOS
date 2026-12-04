/**
 * Same-origin API client for the tenant dashboard.
 *
 * Requests pass through Next middleware, which validates the HttpOnly access
 * cookie and forwards it to Fastify. A 401 triggers one refresh attempt using
 * the HttpOnly refresh cookie, then retries the original request once.
 */
import { useAuthStore } from '@/store/auth';

let refreshInFlight: Promise<Response | null> | null = null;

function refreshSessionOnce(): Promise<Response | null> {
  if (!refreshInFlight) {
    refreshInFlight = fetch('/api/auth/refresh', {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
    })
      .catch(() => null)
      .finally(() => {
        refreshInFlight = null;
      });
  }

  return refreshInFlight;
}

export class ApiError extends Error {
  constructor(public status: number, message: string, public body?: unknown) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { token?: string | undefined } = {},
): Promise<T> {
  const { token, ...fetchOptions } = options;
  let effectiveToken = token;

  // Explicit tokens are retained for existing client components during the
  // transition. The current browser auth store intentionally holds no token.
  if (!effectiveToken && typeof window !== 'undefined') {
    effectiveToken = useAuthStore.getState().token ?? undefined;
  }

  const headers = new Headers(fetchOptions.headers);
  if (fetchOptions.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (effectiveToken) headers.set('Authorization', `Bearer ${effectiveToken}`);

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `/api/backend/v1${normalizedPath}`;

  const send = () =>
    fetch(url, {
      ...fetchOptions,
      headers,
      credentials: 'same-origin',
      cache: 'no-store',
    });

  let response = await send();

  if (response.status === 401 && !normalizedPath.startsWith('/auth/')) {
    const refreshResponse = await refreshSessionOnce();

    if (refreshResponse?.ok) {
      // Next middleware reads the newly rotated HttpOnly cookie and replaces
      // any stale Authorization header while forwarding the retry upstream.
      headers.delete('Authorization');
      response = await send();
    }
  }

  if (!response.ok) {
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      // Some infrastructure errors return an empty or non-JSON response.
    }
    throw new ApiError(response.status, `API ${response.status}: ${normalizedPath}`, body);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const apiClient = {
  get: <T>(path: string, opts?: { token?: string | undefined }) =>
    request<T>(path, { method: 'GET', ...opts }),
  post: <T>(path: string, body: unknown, opts?: { token?: string | undefined }) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body), ...opts }),
  put: <T>(path: string, body: unknown, opts?: { token?: string | undefined }) =>
    request<T>(path, { method: 'PUT', body: JSON.stringify(body), ...opts }),
  patch: <T>(path: string, body: unknown, opts?: { token?: string | undefined }) =>
    request<T>(path, { method: 'PATCH', body: JSON.stringify(body), ...opts }),
  delete: <T>(path: string, opts?: { token?: string | undefined }) =>
    request<T>(path, { method: 'DELETE', ...opts }),
};
