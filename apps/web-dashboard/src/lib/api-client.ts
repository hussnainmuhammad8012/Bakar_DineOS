/**
 * Same-origin API client for the tenant dashboard.
 *
 * Requests go through the Next.js rewrite at /api/backend. Middleware verifies
 * the HttpOnly access-token cookie and forwards it as a Bearer credential to
 * Fastify, avoiding browser-side API host configuration and CORS coupling.
 */
import { useAuthStore } from '@/store/auth';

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

  // Explicit tokens are retained for server-rendered callers during the
  // migration. Browser requests normally authenticate through the HttpOnly
  // cookie handled by Next middleware.
  if (!effectiveToken && typeof window !== 'undefined') {
    effectiveToken = useAuthStore.getState().token || undefined;
  }

  const headers = new Headers(fetchOptions.headers);
  if (fetchOptions.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (effectiveToken) headers.set('Authorization', `Bearer ${effectiveToken}`);

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const res = await fetch(`/api/backend/v1${normalizedPath}`, {
    ...fetchOptions,
    headers,
    credentials: 'same-origin',
  });

  if (!res.ok) {
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      // Some infrastructure errors return an empty or non-JSON response.
    }
    throw new ApiError(res.status, `API ${res.status}: ${normalizedPath}`, body);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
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
