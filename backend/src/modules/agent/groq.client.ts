import {
  BadGatewayException,
  HttpException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { sleep } from '../../common/http/rate-limiter.js';
import { AppConfigService } from '../../config/app-config.service.js';

export interface GroqToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

export interface GroqChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: GroqToolCall[];
  tool_call_id?: string;
  name?: string;
}

export interface GroqToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface GroqUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
}

export interface GroqCompletion {
  message: GroqChatMessage;
  model: string;
  usage?: GroqUsage;
  finishReason?: string;
}

@Injectable()
export class GroqClient {
  private readonly logger = new Logger(GroqClient.name);

  constructor(private readonly config: AppConfigService) {}

  get configured(): boolean {
    return this.config.groqConfigured;
  }

  get model(): string {
    return this.config.get('GROQ_MODEL');
  }

  async complete(
    messages: GroqChatMessage[],
    tools?: GroqToolDefinition[],
  ): Promise<GroqCompletion> {
    const apiKey = this.config.get('GROQ_API_KEY');

    if (!apiKey) {
      throw new ServiceUnavailableException({
        code: 'AGENT_NOT_CONFIGURED',
        message: 'GROQ_API_KEY is not configured; the AI analyst is disabled',
      });
    }

    const retries = this.config.get('GROQ_MAX_RETRIES');
    const url = `${this.config.get('GROQ_BASE_URL').replace(/\/+$/, '')}/chat/completions`;
    const payload: Record<string, unknown> = {
      model: this.model,
      messages,
      temperature: 0.2,
      max_tokens: 1_200,
    };

    if (tools && tools.length > 0) {
      payload.tools = tools;
      payload.tool_choice = 'auto';
    }

    for (let attempt = 0; attempt <= retries; attempt += 1) {
      const startedAt = Date.now();

      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(this.config.get('GROQ_TIMEOUT_MS')),
        });
        const durationMs = Date.now() - startedAt;

        if (!response.ok) {
          const retryable = response.status === 429 || response.status >= 500;
          this.logger.warn(
            `Groq request failed status=${response.status} attempt=${attempt + 1} durationMs=${durationMs}${retryable && attempt < retries ? ' retrying' : ''}`,
          );

          if (retryable && attempt < retries) {
            await sleep(this.backoffMs(attempt, response.headers.get('retry-after')));
            continue;
          }

          throw new ServiceUnavailableException({
            code: response.status === 429 ? 'AGENT_RATE_LIMITED' : 'AGENT_UPSTREAM_ERROR',
            message: `The language model provider responded with HTTP ${response.status}`,
          });
        }

        const body: unknown = await response.json();
        const completion = this.parseCompletion(body);

        this.logger.log(
          `Groq completion ok model=${completion.model} durationMs=${durationMs} tools=${tools?.length ?? 0} tokens=${completion.usage?.total_tokens ?? 'n/a'}`,
        );

        return completion;
      } catch (error) {
        if (error instanceof HttpException) throw error;

        const name = error instanceof Error ? error.name : '';
        const aborted = name === 'AbortError' || name === 'TimeoutError';
        const message = error instanceof Error ? error.message : String(error);

        this.logger.warn(
          `Groq request error attempt=${attempt + 1}${aborted ? ' timeout' : ''}: ${message}`,
        );

        if (attempt < retries) {
          await sleep(this.backoffMs(attempt, null));
          continue;
        }

        throw new ServiceUnavailableException({
          code: aborted ? 'AGENT_TIMEOUT' : 'AGENT_UNREACHABLE',
          message: aborted
            ? 'The language model provider timed out'
            : 'The language model provider could not be reached',
        });
      }
    }

    throw new ServiceUnavailableException({
      code: 'AGENT_UNREACHABLE',
      message: 'The language model provider could not be reached',
    });
  }

  private backoffMs(attempt: number, retryAfter: string | null): number {
    if (retryAfter) {
      const seconds = Number(retryAfter);
      if (Number.isFinite(seconds) && seconds > 0) {
        return Math.min(seconds * 1_000, 5_000);
      }
    }

    return Math.min(300 * 2 ** attempt + Math.floor(Math.random() * 100), 3_000);
  }

  private parseCompletion(body: unknown): GroqCompletion {
    if (!body || typeof body !== 'object') {
      throw this.invalidResponse('Groq returned an empty body');
    }

    const record = body as {
      model?: unknown;
      choices?: unknown;
      usage?: unknown;
    };

    if (!Array.isArray(record.choices) || record.choices.length === 0) {
      throw this.invalidResponse('Groq returned no choices');
    }

    const choice = record.choices[0] as {
      message?: unknown;
      finish_reason?: unknown;
    } | null;
    const rawMessage = choice?.message;

    if (!rawMessage || typeof rawMessage !== 'object') {
      throw this.invalidResponse('Groq returned no assistant message');
    }

    const messageRecord = rawMessage as Record<string, unknown>;
    const content = typeof messageRecord.content === 'string' ? messageRecord.content : null;
    const toolCalls = this.parseToolCalls(messageRecord.tool_calls);

    if ((content === null || content.trim() === '') && toolCalls.length === 0) {
      throw this.invalidResponse('Groq returned neither content nor tool calls');
    }

    const message: GroqChatMessage = {
      role: 'assistant',
      content,
      ...(toolCalls.length > 0 ? { tool_calls: toolCalls } : {}),
    };

    return {
      message,
      model: typeof record.model === 'string' && record.model ? record.model : this.model,
      usage: this.parseUsage(record.usage),
      finishReason:
        typeof choice?.finish_reason === 'string' ? choice.finish_reason : undefined,
    };
  }

  private parseToolCalls(value: unknown): GroqToolCall[] {
    if (value === undefined || value === null) return [];

    if (!Array.isArray(value)) {
      throw this.invalidResponse('Groq returned malformed tool calls');
    }

    return value.map((item, index) => {
      const record = item as Record<string, unknown> | null;
      const fn = record?.function as Record<string, unknown> | undefined;

      if (!fn || typeof fn.name !== 'string' || typeof fn.arguments !== 'string') {
        throw this.invalidResponse('Groq returned an invalid tool call');
      }

      return {
        id:
          typeof record?.id === 'string' && record.id.length > 0
            ? record.id
            : `call_${index}`,
        type: 'function',
        function: {
          name: fn.name,
          arguments: fn.arguments,
        },
      };
    });
  }

  private parseUsage(value: unknown): GroqUsage | undefined {
    if (!value || typeof value !== 'object') return undefined;
    const record = value as Record<string, unknown>;
    const toNumber = (input: unknown): number | undefined =>
      typeof input === 'number' && Number.isFinite(input) ? input : undefined;

    return {
      prompt_tokens: toNumber(record.prompt_tokens),
      completion_tokens: toNumber(record.completion_tokens),
      total_tokens: toNumber(record.total_tokens),
    };
  }

  private invalidResponse(message: string): BadGatewayException {
    return new BadGatewayException({
      code: 'AGENT_INVALID_RESPONSE',
      message,
    });
  }
}
