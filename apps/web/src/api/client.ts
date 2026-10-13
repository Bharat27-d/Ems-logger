import { auth } from '../config/firebase';

const BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.VITE_BACKEND_URL ? `${import.meta.env.VITE_BACKEND_URL}/api/v1` : undefined) ||
  (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? '/api/v1'
    : 'https://ems-logger-api.onrender.com/api/v1');

export class ApiError extends Error {
  public code: string;
  public status: number;
  public details?: unknown;

  constructor(message: string, status: number, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = endpoint.startsWith('http') ? endpoint : `${BASE_URL}${endpoint}`;
  const headers = new Headers(options.headers || {});

  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  // Inject current Firebase Auth ID token if signed in
  const currentUser = auth.currentUser;
  if (currentUser) {
    try {
      const idToken = await currentUser.getIdToken();
      headers.set('Authorization', `Bearer ${idToken}`);
    } catch (err) {
      console.warn('Failed to obtain Firebase ID token', err);
    }
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  // Handle No Content
  if (response.status === 204) {
    return {} as T;
  }

  // Handle binary downloads
  if (
    response.headers.get('Content-Type')?.includes('spreadsheetml') ||
    response.headers.get('Content-Type')?.includes('octet-stream')
  ) {
    return (await response.blob()) as unknown as T;
  }

  let data: any;
  try {
    data = await response.json();
  } catch {
    data = { success: response.ok, error: { message: response.statusText } };
  }

  if (!response.ok) {
    let message = data?.error?.message || response.statusText || 'An unexpected error occurred';
    const code = data?.error?.code || `HTTP_${response.status}`;
    const details = data?.error?.details;
    if (details && Array.isArray(details) && details.length > 0) {
      const fieldDetails = details
        .map((d: any) => `${d.field ? `${d.field}: ` : ''}${d.message}`)
        .join('; ');
      message = `${message}: ${fieldDetails}`;
    }
    throw new ApiError(message, response.status, code, details);
  }

  return (data?.data !== undefined ? data.data : data) as T;
}

export const api = {
  get<T>(endpoint: string, options?: RequestInit): Promise<T> {
    return request<T>(endpoint, { ...options, method: 'GET' });
  },

  post<T>(endpoint: string, body?: unknown, options?: RequestInit): Promise<T> {
    return request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  },

  patch<T>(endpoint: string, body?: unknown, options?: RequestInit): Promise<T> {
    return request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  },

  delete<T>(endpoint: string, options?: RequestInit): Promise<T> {
    return request<T>(endpoint, { ...options, method: 'DELETE' });
  },

  async download(endpoint: string, body: unknown, defaultFilename = 'export.xlsx'): Promise<void> {
    const blob = await request<Blob>(endpoint, {
      method: 'POST',
      body: JSON.stringify(body),
    });

    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = defaultFilename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  },
};
