import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, get, patch, post, request } from '../api/client.js';
import { jsonResponse } from './test-utils.js';

describe('API client', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('unwraps successful responses', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: { ok: true } }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(get<{ data: { ok: boolean } }>('/market/overview')).resolves.toEqual({ data: { ok: true } });
    expect(fetchMock.mock.calls[0]?.[0]).toContain('/api/market/overview');
  });

  it('throws ApiError with backend error envelope', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({
          error: {
            code: 'PERSISTENCE_DISABLED',
            message: 'Database URL is not configured',
            requestId: 'req-1',
            timestamp: '2026-11-23T00:00:00.000Z',
            path: '/api/quantitative/analyze',
          },
        }, 503),
      ),
    );

    await expect(post('/quantitative/analyze', { limit: 15 })).rejects.toMatchObject({
      name: 'ApiError',
      status: 503,
      body: { code: 'PERSISTENCE_DISABLED' },
    });
  });

  it('maps network failures to NETWORK_ERROR', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    await expect(get('/market/assets?limit=1')).rejects.toBeInstanceOf(ApiError);
    await expect(get('/market/assets?limit=1')).rejects.toMatchObject({ body: { code: 'NETWORK_ERROR' } });
  });

  it('handles invalid JSON error bodies', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('not-json', { status: 500, statusText: 'Server Error' })));
    await expect(get('/broken')).rejects.toMatchObject({
      status: 500,
      body: { code: 'UNKNOWN_ERROR', message: 'Server Error', path: '/broken' },
    });
  });

  it('handles partial error envelope', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ error: { message: 'Bad' } }, 400)));
    await expect(get('/partial')).rejects.toMatchObject({
      status: 400,
      body: { code: 'UNKNOWN_ERROR', message: 'Bad', path: '/partial' },
    });
  });

  it('maps aborted requests to TIMEOUT', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
    })));
    const promise = get('/slow');
    const assertion = expect(promise).rejects.toMatchObject({ body: { code: 'TIMEOUT' } });
    await vi.advanceTimersByTimeAsync(60_001);
    await assertion;
    vi.useRealTimers();
  });

  it('sends patch body as JSON', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: { ok: true } }));
    vi.stubGlobal('fetch', fetchMock);
    await patch('/notifications/1/read', { read: true });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe('PATCH');
    expect(init.body).toBe(JSON.stringify({ read: true }));
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
  });

  it('throws INVALID_RESPONSE on empty success body', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 200 })));
    await expect(request('/empty')).rejects.toMatchObject({ body: { code: 'INVALID_RESPONSE' } });
  });
});
