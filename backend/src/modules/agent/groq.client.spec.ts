import {
  BadGatewayException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { AppConfigService } from '../../config/app-config.service.js';
import { GroqClient } from './groq.client.js';

function makeConfig(overrides: Record<string, unknown> = {}): AppConfigService {
  const values: Record<string, unknown> = {
    GROQ_API_KEY: 'test-key',
    GROQ_BASE_URL: 'https://groq.test/v1',
    GROQ_MODEL: 'test-model',
    GROQ_TIMEOUT_MS: 1_000,
    GROQ_MAX_RETRIES: 0,
    ...overrides,
  };

  return {
    groqConfigured: Boolean(values.GROQ_API_KEY),
    get: (key: string) => values[key],
  } as unknown as AppConfigService;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function completionBody(content: string | null, toolCalls?: unknown) {
  return {
    model: 'test-model',
    choices: [
      {
        finish_reason: toolCalls ? 'tool_calls' : 'stop',
        message: {
          role: 'assistant',
          content,
          ...(toolCalls ? { tool_calls: toolCalls } : {}),
        },
      },
    ],
    usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('GroqClient', () => {
  it('rejects calls when the API key is missing', async () => {
    const client = new GroqClient(makeConfig({ GROQ_API_KEY: undefined }));

    const error = await client
      .complete([{ role: 'user', content: 'hola' }])
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect((error as ServiceUnavailableException).getResponse()).toMatchObject({
      code: 'AGENT_NOT_CONFIGURED',
    });
  });

  it('sends the model, messages and tools and returns the assistant message', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse(completionBody('respuesta')));
    vi.stubGlobal('fetch', fetchMock);
    const client = new GroqClient(makeConfig());

    const completion = await client.complete(
      [{ role: 'user', content: 'hola' }],
      [
        {
          type: 'function',
          function: {
            name: 'get_market_overview',
            description: 'overview',
            parameters: { type: 'object', properties: {} },
          },
        },
      ],
    );

    expect(completion.message.content).toBe('respuesta');
    expect(completion.model).toBe('test-model');
    expect(completion.usage?.total_tokens).toBe(15);

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const rawBody = typeof init.body === 'string' ? init.body : '';
    const body = JSON.parse(rawBody) as Record<string, unknown>;
    expect(body.model).toBe('test-model');
    expect(body.tool_choice).toBe('auto');
    expect(Array.isArray(body.tools)).toBe(true);
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer test-key');
  });

  it('parses tool calls, including missing ids', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(
          completionBody(null, [
            { function: { name: 'get_market_overview', arguments: '{}' } },
          ]),
        ),
      ),
    );
    const client = new GroqClient(makeConfig());

    const completion = await client.complete([{ role: 'user', content: 'hola' }]);

    expect(completion.message.tool_calls).toEqual([
      {
        id: 'call_0',
        type: 'function',
        function: { name: 'get_market_overview', arguments: '{}' },
      },
    ]);
  });

  it('retries rate limits and then succeeds', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'retry-after': '0.001' } }))
      .mockResolvedValueOnce(jsonResponse(completionBody('ok')));
    vi.stubGlobal('fetch', fetchMock);
    const client = new GroqClient(makeConfig({ GROQ_MAX_RETRIES: 1 }));

    const completion = await client.complete([{ role: 'user', content: 'hola' }]);

    expect(completion.message.content).toBe('ok');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not retry client errors', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('nope', { status: 400 }));
    vi.stubGlobal('fetch', fetchMock);
    const client = new GroqClient(makeConfig({ GROQ_MAX_RETRIES: 3 }));

    const error = await client
      .complete([{ role: 'user', content: 'hola' }])
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect((error as ServiceUnavailableException).getResponse()).toMatchObject({
      code: 'AGENT_UPSTREAM_ERROR',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rejects malformed provider responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ model: 'test-model', choices: [] })),
    );
    const client = new GroqClient(makeConfig());

    const error = await client
      .complete([{ role: 'user', content: 'hola' }])
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(BadGatewayException);
    expect((error as BadGatewayException).getResponse()).toMatchObject({
      code: 'AGENT_INVALID_RESPONSE',
    });
  });

  it('maps network failures to a provider error after retries', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
    vi.stubGlobal('fetch', fetchMock);
    const client = new GroqClient(makeConfig({ GROQ_MAX_RETRIES: 1 }));

    const error = await client
      .complete([{ role: 'user', content: 'hola' }])
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect((error as ServiceUnavailableException).getResponse()).toMatchObject({
      code: 'AGENT_UNREACHABLE',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('maps timeouts explicitly', async () => {
    const timeout = Object.assign(new Error('The operation was aborted'), {
      name: 'AbortError',
    });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(timeout));
    const client = new GroqClient(makeConfig());

    const error = await client
      .complete([{ role: 'user', content: 'hola' }])
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect((error as ServiceUnavailableException).getResponse()).toMatchObject({
      code: 'AGENT_TIMEOUT',
    });
  });
});
