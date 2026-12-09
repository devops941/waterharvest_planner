import axios, { AxiosError } from 'axios';

export type ApiResult<T> = {
  success: boolean;
  data?: T;
  error?: string;
  warnings?: string[];
};

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'
).replace(/\/+$/, '');

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

/**
 * Normalize path so callers can pass either '/api/rainfall/datasets' or '/rainfall/datasets'
 * without duplicating '/api' when baseURL already ends with '/api'.
 */
function normalizePath(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  if (API_BASE_URL.endsWith('/api') && url.startsWith('/api/')) {
    return url.slice(4); // strip leading '/api'
  }
  if (API_BASE_URL.endsWith('/api') && url === '/api') {
    return '/';
  }
  return url;
}

function extractErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const ax = err as AxiosError<ApiResult<unknown>>;
    const data = ax.response?.data;
    if (data && typeof data === 'object' && 'error' in data && data.error) {
      return data.error;
    }
    if (ax.response) {
      return `HTTP ${ax.response.status}: ${ax.response.statusText}`;
    }
    if (ax.code === 'ERR_NETWORK' || ax.message.includes('Network Error')) {
      const hint = API_BASE_URL.includes('localhost')
        ? 'Ensure the backend server is running on port 5000.'
        : 'Check that the backend deployment is live, CORS is enabled, and Vercel Deployment Protection is disabled.';
      return `Cannot reach backend API at ${API_BASE_URL}. ${hint}`;
    }
    return ax.message;
  }
  return err instanceof Error ? err.message : 'Request failed';
}

function unwrap<T>(payload: ApiResult<T>): T {
  if (!payload || !payload.success) {
    throw new Error(payload?.error ?? 'Request failed');
  }
  return payload.data as T;
}

export async function apiGet<T>(url: string): Promise<T> {
  try {
    const res = await apiClient.get<ApiResult<T>>(normalizePath(url));
    return unwrap(res.data);
  } catch (err) {
    throw new Error(extractErrorMessage(err));
  }
}

export async function apiPost<T>(url: string, body?: unknown): Promise<T> {
  try {
    const res = await apiClient.post<ApiResult<T>>(normalizePath(url), body);
    return unwrap(res.data);
  } catch (err) {
    throw new Error(extractErrorMessage(err));
  }
}

export async function apiPut<T>(url: string, body?: unknown): Promise<T> {
  try {
    const res = await apiClient.put<ApiResult<T>>(normalizePath(url), body);
    return unwrap(res.data);
  } catch (err) {
    throw new Error(extractErrorMessage(err));
  }
}

export async function apiDelete<T = { deleted: boolean }>(url: string): Promise<T> {
  try {
    const res = await apiClient.delete<ApiResult<T>>(normalizePath(url));
    return unwrap(res.data);
  } catch (err) {
    throw new Error(extractErrorMessage(err));
  }
}

export async function apiUpload<T>(url: string, formData: FormData): Promise<T> {
  try {
    const res = await apiClient.post<ApiResult<T>>(normalizePath(url), formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return unwrap(res.data);
  } catch (err) {
    throw new Error(extractErrorMessage(err));
  }
}

export async function apiDownloadBlob(
  url: string,
  body: unknown,
  fallbackFilename: string,
): Promise<void> {
  try {
    const res = await apiClient.post<Blob>(normalizePath(url), body, {
      responseType: 'blob',
    });
    const disposition = res.headers['content-disposition'] as string | undefined;
    const match = disposition?.match(/filename="([^"]+)"/);
    const filename = match?.[1] ?? fallbackFilename;

    const blobUrl = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(blobUrl);
  } catch (err) {
    if (axios.isAxiosError(err) && err.response?.data instanceof Blob) {
      const text = await err.response.data.text();
      try {
        const parsed = JSON.parse(text) as ApiResult<unknown>;
        if (parsed.error) throw new Error(parsed.error);
      } catch {
        // ignore JSON parse errors
      }
    }
    throw new Error(extractErrorMessage(err));
  }
}
