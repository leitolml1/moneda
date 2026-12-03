export interface ApiErrorBody {
  code: string;
  message: string;
  details?: unknown;
  requestId: string | null;
  timestamp: string;
  path: string;
}

const RAW_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
const BASE_URL = RAW_BASE_URL.replace(/\/+$/, '');
const DEFAULT_TIMEOUT_MS = 20_000;

function fallbackBody(code: string, message: string, path: string): ApiErrorBody {
  return {
    code,
    message,
    requestId: null,
    timestamp: new Date().toISOString(),
    path,
  };
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: ApiErrorBody;

  constructor(status: number, body: ApiErrorBody) {
    super(body.message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

function combineSignals(external: AbortSignal | null | undefined, timeout: AbortSignal): AbortSignal {
  if (!external) return timeout;
  const withAny = AbortSignal as unknown as { any?: (signals: AbortSignal[]) => AbortSignal };
  return withAny.any ? withAny.any([external, timeout]) : timeout;
}

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const timeoutController = new AbortController();
  const timeoutId = setTimeout(() => timeoutController.abort(), DEFAULT_TIMEOUT_MS);
  const url = `${BASE_URL}/api${path}`;
  const headers = new Headers({ Accept: 'application/json' });
  if (init.body) headers.set('Content-Type', 'application/json');
  if (init.headers) new Headers(init.headers).forEach((value, key) => headers.set(key, value));

  try {
    const response = await fetch(url, {
      ...init,
      signal: combineSignals(init.signal, timeoutController.signal),
      headers,
    });

    const text = await response.text();
    let body: unknown = null;
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = null;
      }
    }

    if (!response.ok) {
      const error = (body as { error?: Partial<ApiErrorBody> } | null)?.error;
      throw new ApiError(
        response.status,
        error
          ? {
              code: error.code ?? 'UNKNOWN_ERROR',
              message: error.message ?? response.statusText,
              details: error.details,
              requestId: error.requestId ?? null,
              timestamp: error.timestamp ?? new Date().toISOString(),
              path: error.path ?? path,
            }
          : fallbackBody('UNKNOWN_ERROR', response.statusText || `HTTP ${response.status}`, path),
      );
    }

    if (body === null) {
      throw new ApiError(200, fallbackBody('INVALID_RESPONSE', 'Empty response from backend', path));
    }

    return body as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;

    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError(0, fallbackBody('TIMEOUT', 'Backend request timed out', path));
    }

    throw new ApiError(
      0,
      fallbackBody(
        'NETWORK_ERROR',
        error instanceof Error ? error.message : 'Cannot reach the backend',
        path,
      ),
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

export function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  return request<T>(path, { signal });
}

export function post<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    body: JSON.stringify(body ?? {}),
  });
}

export function patch<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method: 'PATCH',
    body: JSON.stringify(body ?? {}),
  });
}
