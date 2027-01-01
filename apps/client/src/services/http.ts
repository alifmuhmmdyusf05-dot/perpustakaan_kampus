import { API_BASE_URL } from './env';
import { sessionStore } from './session';
import type { ApiEnvelope, ApiErrorBody, ApiErrorDetail, LoginResponse } from './types';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ApiErrorDetail[];
  readonly requestId: string;

  constructor(status: number, code: string, message: string, details: ApiErrorDetail[], requestId: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  auth?: boolean;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

function isErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== 'object' || value === null) return false;
  const error = (value as { error?: unknown }).error;
  return typeof error === 'object' && error !== null && typeof (error as { code?: unknown }).code === 'string';
}

function toApiError(status: number, payload: unknown, fallbackRequestId: string): ApiError {
  if (isErrorBody(payload)) {
    const { code, message, details, requestId } = payload.error;
    return new ApiError(status, code, message, details ?? [], requestId || fallbackRequestId);
  }
  return new ApiError(status, 'INTERNAL_ERROR', 'Terjadi kesalahan pada server.', [], fallbackRequestId);
}

let refreshPromise: Promise<string | null> | null = null;

/** Single-flight refresh: dua refresh paralel dengan token sama memicu reuse detection. */
export function refreshSession(): Promise<string | null> {
  refreshPromise ??= (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        sessionStore.clear();
        return null;
      }
      const payload = (await response.json()) as ApiEnvelope<LoginResponse>;
      sessionStore.set(payload.data.accessToken, payload.data.user);
      return payload.data.accessToken;
    } catch {
      sessionStore.clear();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

async function rawRequest(path: string, options: RequestOptions, token: string | null): Promise<Response> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.headers ?? {}),
  };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    credentials: 'include',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal,
  });
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<ApiEnvelope<T>> {
  const useAuth = options.auth !== false;
  let token = useAuth ? sessionStore.getAccessToken() : null;
  let response = await rawRequest(path, options, token);

  if (response.status === 401 && useAuth) {
    const refreshed = await refreshSession();
    if (refreshed) {
      token = refreshed;
      response = await rawRequest(path, options, token);
    }
  }

  const requestId = response.headers.get('X-Request-Id') ?? '';
  if (response.status === 204) {
    return { data: undefined as T, meta: { requestId } };
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw toApiError(response.status, payload, requestId);
  }
  return payload as ApiEnvelope<T>;
}

export async function apiData<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return (await apiRequest<T>(path, options)).data;
}

export function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Terjadi kesalahan. Coba lagi.';
}

export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) return {};
  const result: Record<string, string> = {};
  for (const detail of error.details) {
    if (!result[detail.field]) result[detail.field] = detail.message;
  }
  return result;
}
