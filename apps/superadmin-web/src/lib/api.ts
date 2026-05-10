// Centralised API client for superadmin-web
// All requests automatically attach the stored JWT token

const API_BASE = process.env.NEXT_PUBLIC_SUPERADMIN_API_URL || 'http://localhost:4001';

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('superadmin_token');
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_BASE}/api/superadmin/v1${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {}),
    },
  });

  if (res.status === 401) {
    localStorage.removeItem('superadmin_token');
    window.location.href = '/';
    throw new Error('Session expired');
  }

  let data: any;
  try {
    data = await res.json();
  } catch {
    data = { message: `Server error (${res.status}): ${res.statusText}` };
  }

  if (!res.ok) {
    throw new Error(data.message || data.error || 'Request failed');
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};

export default api;
