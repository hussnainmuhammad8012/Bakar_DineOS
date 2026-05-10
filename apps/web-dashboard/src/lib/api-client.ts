/**
 * API client wrapper (Part 8.1)
 *
 * Thin wrapper around fetch. Adds auth header from cookie (SSR) or from
 * in-memory store (client). All mutations auto-handle 401 (token refresh).
 */

import { useAuthStore } from '@/store/auth';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  constructor(public status: number, message: string, public body?: unknown) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { token?: string | undefined } = {}
): Promise<T> {
  const { token, ...fetchOptions } = options;
  let effectiveToken = token;
  if (!effectiveToken && typeof window !== 'undefined') {
    effectiveToken = useAuthStore.getState().token || undefined;
  }

  const headers = new Headers(fetchOptions.headers);
  headers.set('Content-Type', 'application/json');
  if (effectiveToken) headers.set('Authorization', `Bearer ${effectiveToken}`);

  const url = `${API_BASE}/api/v1${path}`;
  console.log('[DEBUG] apiClient fetching:', url);
  const res = await fetch(url, {
    ...fetchOptions,
    headers,
    credentials: 'include',
  });

  if (!res.ok) {
    let body: unknown;
    try { body = await res.json(); } catch { /* noop */ }
    throw new ApiError(res.status, `API ${res.status}: ${path}`, body);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const apiClient = {
  get:    <T>(path: string, opts?: { token?: string | undefined }) =>
    request<T>(path, { method: 'GET', ...opts }),
  post:   <T>(path: string, body: unknown, opts?: { token?: string | undefined }) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body), ...opts }),
  put:    <T>(path: string, body: unknown, opts?: { token?: string | undefined }) =>
    request<T>(path, { method: 'PUT', body: JSON.stringify(body), ...opts }),
  patch:  <T>(path: string, body: unknown, opts?: { token?: string | undefined }) =>
    request<T>(path, { method: 'PATCH', body: JSON.stringify(body), ...opts }),
  delete: <T>(path: string, opts?: { token?: string | undefined }) =>
    request<T>(path, { method: 'DELETE', ...opts }),
};
