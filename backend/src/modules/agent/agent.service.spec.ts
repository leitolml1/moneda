import {
  BadGatewayException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { AppConfigService } from '../../config/app-config.service.js';
import type { AgentTools } from './agent.tools.js';
import { AgentService, MAX_TOOL_ROUNDS } from './agent.service.js';
import type { AgentToolExecution } from './agent.types.js';
import type { GroqClient, GroqCompletion, GroqToolCall } from './groq.client.js';

function makeConfig(language: 'es' | 'en' = 'es'): AppConfigService {
  return {
    get: (key: string) => (key === 'AGENT_LANGUAGE' ? language : undefined),
  } as unknown as AppConfigService;
}

function makeGroq(complete: ReturnType<typeof vi.fn>): GroqClient {
  return {
    configured: true,
    model: 'test-model',
    complete,
  } as unknown as GroqClient;
}

function makeTools(execute: ReturnType<typeof vi.fn>) {
  const tools = {
    definitions: vi.fn().mockReturnValue([
      {
        type: 'function',
        function: {
          name: 'get_market_overview',
          description: 'overview',
          parameters: { type: 'object', properties: {} },
        },
      },
    ]),
    createContext: vi.fn().mockReturnValue({ persistenceEnabled: false }),
    execute,
  } as unknown as AgentTools;

  return tools;
}

function answerCompletion(content: string): GroqCompletion {
  return {
    message: { role: 'assistant', content },
    model: 'test-model',
  };
}

function toolCompletion(toolCalls: GroqToolCall[]): GroqCompletion {
  return {
    message: { role: 'assistant', content: null, tool_calls: toolCalls },
    model: 'test-model',
  };
}

function toolCall(name: string, args: Record<string, unknown>, id = 'call_1'): GroqToolCall {
  return {
    id,
    type: 'function',
    function: { name, arguments: JSON.stringify(args) },
  };
}

function execution(overrides: Partial<AgentToolExecution> = {}): AgentToolExecution {
  return {
    name: 'get_market_overview',
    arguments: {},
    ok: true,
    durationMs: 5,
    summary: 'ok',
    payload: { ok: true, data: {} },
    citations: [],
    warnings: [],
    ...overrides,
  };
}

describe('AgentService', () => {
  it('reports status with the configured model and tools', () => {
    const service = new AgentService(
      makeConfig(),
      makeGroq(vi.fn()),
      makeTools(vi.fn()),
    );

    expect(service.status()).toMatchObject({
      configured: true,
      model: 'test-model',
      language: 'es',
      maxToolRounds: MAX_TOOL_ROUNDS,
      tools: ['get_market_overview'],
    });
  });

  it('reports English status when AGENT_LANGUAGE=en', () => {
    const service = new AgentService(
      makeConfig('en'),
      makeGroq(vi.fn()),
      makeTools(vi.fn()),
    );

    expect(service.status()).toMatchObject({
      language: 'en',
    });
    expect(service.status().disclaimer).toContain('not probabilities of profit');
  });

  it('rejects chat when Groq is not configured', async () => {
    const groq = { configured: false, model: 'test-model', complete: vi.fn() } as unknown as GroqClient;
    const service = new AgentService(makeConfig(), groq, makeTools(vi.fn()));

    const error = await service
      .chat({ message: '¿Qué pasa en el mercado?' })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect((error as ServiceUnavailableException).getResponse()).toMatchObject({
      code: 'AGENT_NOT_CONFIGURED',
    });
  });

  it('answers without tools when the model does not request any', async () => {
    const execute = vi.fn();
    const complete = vi.fn().mockResolvedValue(answerCompletion('Hola, mercado estable.'));
    const service = new AgentService(makeConfig(), makeGroq(complete), makeTools(execute));

    const answer = await service.chat({ message: 'hola' });

    expect(answer.message.content).toBe('Hola, mercado estable.');
    expect(answer.tools).toEqual([]);
    expect(answer.citations).toEqual([]);
    expect(answer.disclaimer).toContain('no probabilidades de beneficio');
    expect(execute).not.toHaveBeenCalled();
  });

  it('returns an English fallback when the model returns no content', async () => {
    const complete = vi.fn().mockResolvedValue(answerCompletion(''));
    const service = new AgentService(makeConfig('en'), makeGroq(complete), makeTools(vi.fn()));

    const answer = await service.chat({ message: 'hello' });

    expect(answer.language).toBe('en');
    expect(answer.message.content).toContain('model returned no final text');
    expect(answer.disclaimer).toContain('not probabilities of profit');
  });

  it('executes tool calls, merges citations and feeds results back to the model', async () => {
    const execute = vi.fn().mockResolvedValue(
      execution({
        citations: [
          {
            label: 'Datos de mercado CoinMarketCap',
            source: 'coinmarketcap',
            asOf: '2026-11-23T10:00:00.000Z',
            symbols: ['BTC'],
          },
        ],
        warnings: ['Datos en caché'],
      }),
    );
    const complete = vi
      .fn()
      .mockResolvedValueOnce(toolCompletion([toolCall('get_market_overview', { limit: 5 })]))
      .mockResolvedValueOnce(answerCompletion('El mercado sube.'));
    const service = new AgentService(makeConfig(), makeGroq(complete), makeTools(execute));

    const answer = await service.chat({ message: '¿Cómo está el mercado?' });

    expect(answer.message.content).toBe('El mercado sube.');
    expect(answer.tools).toHaveLength(1);
    expect(answer.tools[0]).toMatchObject({ name: 'get_market_overview', ok: true });
    expect(answer.citations).toEqual([
      expect.objectContaining({
        source: 'coinmarketcap',
        asOf: '2026-11-23T10:00:00.000Z',
        symbols: ['BTC'],
      }),
    ]);
    expect(answer.warnings).toContain('Datos en caché');

    const secondCallMessages = complete.mock.calls[1][0] as Array<{
      role: string;
      tool_call_id?: string;
      content: string | null;
    }>;
    const toolMessage = secondCallMessages.find((message) => message.role === 'tool');
    expect(toolMessage?.tool_call_id).toBe('call_1');
    expect(toolMessage?.content).toContain('"ok":true');
  });

  it('passes empty arguments when the model emits invalid JSON', async () => {
    const execute = vi.fn().mockResolvedValue(execution());
    const complete = vi
      .fn()
      .mockResolvedValueOnce(
        toolCompletion([
          {
            id: 'call_bad',
            type: 'function',
            function: { name: 'get_market_overview', arguments: '{not-json' },
          },
        ]),
      )
      .mockResolvedValueOnce(answerCompletion('Listo.'));
    const service = new AgentService(makeConfig(), makeGroq(complete), makeTools(execute));

    await service.chat({ message: 'mercado' });

    expect(execute).toHaveBeenCalledWith('get_market_overview', {}, expect.anything());
  });

  it('stops after the tool-round limit with an explicit warning', async () => {
    const execute = vi.fn().mockResolvedValue(execution());
    const complete = vi.fn();
    for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
      complete.mockResolvedValueOnce(
        toolCompletion([toolCall('get_market_overview', {}, `call_${round}`)]),
      );
    }
    complete.mockResolvedValueOnce(answerCompletion('Resumen final con lo obtenido.'));
    const service = new AgentService(makeConfig(), makeGroq(complete), makeTools(execute));

    const answer = await service.chat({ message: 'analiza todo' });

    expect(complete).toHaveBeenCalledTimes(MAX_TOOL_ROUNDS + 1);
    expect(answer.message.content).toContain('Resumen final');
    expect(answer.warnings.join(' ')).toContain('límite de rondas');
    expect(answer.tools).toHaveLength(MAX_TOOL_ROUNDS);
  });

  it('returns a deterministic fallback if the final completion is malformed', async () => {
    const execute = vi.fn().mockResolvedValue(execution());
    const complete = vi.fn();
    for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
      complete.mockResolvedValueOnce(
        toolCompletion([toolCall('get_market_overview', {}, `call_${round}`)]),
      );
    }
    complete.mockRejectedValueOnce(
      new BadGatewayException({ code: 'AGENT_INVALID_RESPONSE', message: 'empty' }),
    );
    const service = new AgentService(makeConfig(), makeGroq(complete), makeTools(execute));

    const answer = await service.chat({ message: 'analiza todo' });

    expect(answer.message.content).toContain('límite de herramientas');
    expect(answer.warnings.join(' ')).toContain('límite de rondas');
  });

  it('merges repeated citations keeping the latest timestamp and union of symbols', async () => {
    const execute = vi
      .fn()
      .mockResolvedValueOnce(
        execution({
          name: 'get_top_opportunities',
          citations: [
            {
              label: 'Motor cuantitativo determinista',
              source: 'quantitative-engine',
              asOf: '2026-11-23T10:00:00.000Z',
              symbols: ['SOL'],
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        execution({
          name: 'get_asset_analysis',
          citations: [
            {
              label: 'Motor cuantitativo determinista',
              source: 'quantitative-engine',
              asOf: '2026-11-23T10:05:00.000Z',
              symbols: ['ETH'],
            },
          ],
        }),
      );
    const complete = vi
      .fn()
      .mockResolvedValueOnce(
        toolCompletion([
          toolCall('get_top_opportunities', {}, 'call_a'),
          toolCall('get_asset_analysis', { symbol: 'ETH' }, 'call_b'),
        ]),
      )
      .mockResolvedValueOnce(answerCompletion('Comparado.'));
    const service = new AgentService(makeConfig(), makeGroq(complete), makeTools(execute));

    const answer = await service.chat({ message: 'compara' });

    expect(answer.citations).toHaveLength(1);
    expect(answer.citations[0]).toMatchObject({
      asOf: '2026-11-23T10:05:00.000Z',
      symbols: ['SOL', 'ETH'],
    });
  });

  it('only sends the last eight history messages to the model', async () => {
    const snapshots: Array<Array<{ role: string; content: string }>> = [];
    const complete = vi.fn().mockImplementation((messages: Array<{ role: string; content: string }>) => {
      snapshots.push([...messages]);
      return Promise.resolve(answerCompletion('ok'));
    });
    const service = new AgentService(makeConfig(), makeGroq(complete), makeTools(vi.fn()));

    const history = Array.from({ length: 12 }, (_, index) => ({
      role: index % 2 === 0 ? ('user' as const) : ('assistant' as const),
      content: `message-${index}`,
    }));

    await service.chat({ message: 'pregunta final', history });

    const messages = snapshots[0];
    expect(messages).toHaveLength(10);
    expect(messages[0].role).toBe('system');
    expect(messages[1].content).toBe('message-4');
    expect(messages[9].content).toBe('pregunta final');
  });
});
