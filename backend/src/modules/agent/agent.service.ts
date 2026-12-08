import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AppConfigService } from '../../config/app-config.service.js';
import { agentDisclaimer, buildSystemPrompt } from './agent.prompt.js';
import { AgentTools } from './agent.tools.js';
import type {
  AgentAnswer,
  AgentCitation,
  AgentChatRequest,
  AgentLanguage,
  AgentStatus,
  AgentToolTrace,
} from './agent.types.js';
import { GroqClient, type GroqChatMessage, type GroqCompletion } from './groq.client.js';

export const MAX_TOOL_ROUNDS = 4;
const MAX_HISTORY_MESSAGES = 8;
const MAX_TOOL_RESULT_CHARS = 24_000;
const MAX_CITATIONS = 8;
const MAX_WARNINGS = 10;

@Injectable()
export class AgentService {
  private readonly logger = new Logger(AgentService.name);

  constructor(
    private readonly config: AppConfigService,
    private readonly groq: GroqClient,
    private readonly tools: AgentTools,
  ) {}

  status(): AgentStatus {
    return {
      configured: this.groq.configured,
      model: this.groq.model,
      language: this.language,
      tools: this.tools.definitions().map((definition) => definition.function.name),
      maxToolRounds: MAX_TOOL_ROUNDS,
      disclaimer: agentDisclaimer(this.language),
    };
  }

  async chat(request: AgentChatRequest): Promise<AgentAnswer> {
    if (!this.groq.configured) {
      throw new ServiceUnavailableException({
        code: 'AGENT_NOT_CONFIGURED',
        message: 'GROQ_API_KEY is not configured; the AI analyst is disabled',
      });
    }

    const language = this.language;
    const conversationId = request.conversationId ?? randomUUID();
    const context = this.tools.createContext(request.contextSymbol, language);
    const toolDefinitions = this.tools.definitions();
    const messages: GroqChatMessage[] = [
      {
        role: 'system',
        content: `${buildSystemPrompt(language, request.contextSymbol)}\n\n${
          language === 'en' ? 'Current UTC time' : 'Fecha UTC actual'
        }: ${new Date().toISOString()}`,
      },
      ...(request.history ?? [])
        .slice(-MAX_HISTORY_MESSAGES)
        .map((message) => ({ role: message.role, content: message.content }) as GroqChatMessage),
      { role: 'user', content: request.message },
    ];

    const traces: AgentToolTrace[] = [];
    const citations = new Map<string, AgentCitation>();
    const warnings = new Set<string>();
    const startedAt = Date.now();

    for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
      const completion = await this.groq.complete(messages, toolDefinitions);
      messages.push(completion.message);

      const toolCalls = completion.message.tool_calls ?? [];

      if (toolCalls.length === 0) {
        this.logger.log(
          `Agent answered conversation=${conversationId} rounds=${round} tools=${traces.length} durationMs=${Date.now() - startedAt}`,
        );

        return this.buildAnswer(
          conversationId,
          completion,
          completion.message.content ?? '',
          traces,
          citations,
          warnings,
          language,
        );
      }

      for (const toolCall of toolCalls) {
        const args = this.parseToolArguments(toolCall.function.arguments);
        const execution = await this.tools.execute(
          toolCall.function.name,
          args,
          context,
        );

        traces.push({
          name: execution.name,
          arguments: execution.arguments,
          ok: execution.ok,
          durationMs: execution.durationMs,
          summary: execution.summary,
        });

        for (const citation of execution.citations) {
          this.mergeCitation(citations, citation);
        }
        for (const warning of execution.warnings) {
          warnings.add(warning);
        }

        messages.push({
          role: 'tool',
          tool_call_id: toolCall.id,
          name: toolCall.function.name,
          content: this.toolContent(execution.payload),
        });
      }
    }

    this.logger.warn(
      `Agent reached tool-round limit conversation=${conversationId} tools=${traces.length} durationMs=${Date.now() - startedAt}`,
    );
    warnings.add(
      language === 'en'
        ? 'Tool-round limit reached; the answer may be incomplete.'
        : 'Se alcanzó el límite de rondas de herramientas; la respuesta puede estar incompleta.',
    );

    const finalCompletion = await this.finalAnswer(messages, language);

    return this.buildAnswer(
      conversationId,
      finalCompletion.completion,
      finalCompletion.content,
      traces,
      citations,
      warnings,
      language,
    );
  }

  private get language(): AgentLanguage {
    return this.config.get('AGENT_LANGUAGE');
  }

  private async finalAnswer(
    messages: GroqChatMessage[],
    language: AgentLanguage,
  ): Promise<{ completion: GroqCompletion; content: string }> {
    const nudge: GroqChatMessage = {
      role: 'system',
      content:
        language === 'en'
          ? 'You have reached the tool-call limit. Answer now using only the tool results already provided. Do not call more tools and do not invent data.'
          : 'Has alcanzado el límite de llamadas a herramientas. Responde ahora usando solo los resultados ya obtenidos. No llames a más herramientas ni inventes datos.',
    };

    try {
      const completion = await this.groq.complete([...messages, nudge]);
      const content = completion.message.content?.trim();

      if (content) {
        return { completion, content };
      }
    } catch (error) {
      if (!(error instanceof BadGatewayException)) {
        throw error;
      }

      this.logger.warn(`Final agent completion failed: ${error.message}`);
    }

    return {
      completion: {
        message: { role: 'assistant', content: '' },
        model: this.groq.model,
      },
      content:
        language === 'en'
          ? 'I could not finish the answer within the tool-call limit. Review the tool trace for the data retrieved and ask a narrower question.'
          : 'No pude completar la respuesta dentro del límite de herramientas. Revisa la traza para ver los datos obtenidos y formula una pregunta más concreta.',
    };
  }

  private buildAnswer(
    conversationId: string,
    completion: GroqCompletion,
    content: string,
    traces: AgentToolTrace[],
    citations: Map<string, AgentCitation>,
    warnings: Set<string>,
    language: AgentLanguage,
  ): AgentAnswer {
    const trimmed = content.trim();

    return {
      conversationId,
      message: {
        role: 'assistant',
        content:
          trimmed ||
          (language === 'en'
            ? 'The data was retrieved, but the model returned no final text. Please retry.'
            : 'Los datos se obtuvieron, pero el modelo no devolvió texto final. Inténtalo de nuevo.'),
      },
      citations: [...citations.values()].slice(0, MAX_CITATIONS),
      tools: traces,
      model: completion.model,
      language,
      generatedAt: new Date().toISOString(),
      warnings: [...warnings].slice(0, MAX_WARNINGS),
      disclaimer: agentDisclaimer(language),
    };
  }

  private mergeCitation(
    citations: Map<string, AgentCitation>,
    citation: AgentCitation,
  ): void {
    const key = `${citation.source}|${citation.label}`;
    const existing = citations.get(key);

    if (!existing) {
      citations.set(key, {
        ...citation,
        ...(citation.symbols ? { symbols: [...new Set(citation.symbols)].slice(0, 12) } : {}),
      });
      return;
    }

    const symbols = [
      ...new Set([...(existing.symbols ?? []), ...(citation.symbols ?? [])]),
    ].slice(0, 12);

    citations.set(key, {
      ...existing,
      asOf: citation.asOf > existing.asOf ? citation.asOf : existing.asOf,
      ...(symbols.length > 0 ? { symbols } : {}),
    });
  }

  private parseToolArguments(raw: string): unknown {
    if (!raw.trim()) return {};

    try {
      return JSON.parse(raw);
    } catch {
      this.logger.warn('Agent produced invalid tool arguments JSON');
      return {};
    }
  }

  private toolContent(payload: Record<string, unknown>): string {
    const text = JSON.stringify(payload);
    return text.length > MAX_TOOL_RESULT_CHARS
      ? `${text.slice(0, MAX_TOOL_RESULT_CHARS)}...(truncated)`
      : text;
  }
}
