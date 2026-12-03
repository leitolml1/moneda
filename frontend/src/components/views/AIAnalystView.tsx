import { AlertTriangle, RotateCw, Send, Sparkles, Wrench } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAgentStatus } from '../../api/queries.js';
import type { AgentAnswer, AgentCitationSource, AgentToolTrace } from '../../api/types.js';
import { useAgentChat, type ChatEntry } from '../../hooks/useAgentChat.js';
import { formatTime } from '../../lib/format.js';
import { Button } from '../ui/button.js';
import { Badge } from '../ui/badge.js';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card.js';
import { ErrorState } from '../common/ErrorState.js';
import { Skeleton } from '../common/Skeleton.js';
import { useI18n } from '../../i18n/I18nProvider.js';

const SOURCE_LABEL: Record<AgentCitationSource, string> = {
  coinmarketcap: 'CoinMarketCap',
  'quantitative-engine': 'Quant Engine',
  'pipeline-history': 'Pipeline History',
};

export function AIAnalystView({ contextSymbol }: { contextSymbol: string | null }) {
  const { t } = useI18n();
  const status = useAgentStatus();
  const { messages, pending, error, send, reset } = useAgentChat(contextSymbol);
  const [input, setInput] = useState('');
  const logRef = useRef<HTMLDivElement>(null);

  const suggestions = [t('ai.suggestion1'), t('ai.suggestion2'), t('ai.suggestion3'), t('ai.suggestion4')];

  const configured = status.data?.data.configured;
  const disabled = pending || configured === false;

  useEffect(() => {
    const node = logRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages]);

  const hasSentAutoQuestion = useRef(false);

  useEffect(() => {
    if (
      contextSymbol &&
      messages.length === 0 &&
      !pending &&
      configured === true &&
      !hasSentAutoQuestion.current
    ) {
      hasSentAutoQuestion.current = true;
      const question = t('ai.autoQuestion', { symbol: contextSymbol });
      void send(question);
    }
  }, [contextSymbol, messages.length, pending, configured, send, t]);

  const submit = (text: string) => {
    const value = text.trim();
    if (!value || disabled) return;
    setInput('');
    void send(value);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-gutter-sm p-gutter-md">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between py-4 px-6">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-ai-accent" aria-hidden="true" />
              <CardTitle className="text-sm font-semibold tracking-tight">{t('ai.title')}</CardTitle>
              {configured === undefined ? <Skeleton className="h-4 w-24" /> : <Badge variant={configured ? 'default' : 'outline'}>{configured ? t('ai.online') : t('ai.noKey')}</Badge>}
            </div>
            <p className="mt-1 font-mono text-mono-xs text-text-muted">
              {t('ai.subtitle')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {contextSymbol ? (
              <span className="rounded-xs border border-border bg-surface px-2 py-1 font-mono text-xs text-text-muted">
                {t('ai.context')}: <span className="text-on-surface">{contextSymbol}</span>
              </span>
            ) : null}
            {messages.length > 0 ? (
              <Button variant="outline" size="sm" onClick={reset}>
                <RotateCw className="h-3 w-3" aria-hidden="true" />
                {t('ai.reset')}
              </Button>
            ) : null}
          </div>
        </CardHeader>
      </Card>

      {status.error ? <ErrorState error={status.error} compact onRetry={() => void status.refetch()} /> : null}

      {configured === false ? (
        <Card className="border border-warning/40 bg-warning-tint">
          <CardContent className="p-4">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
              <div className="font-body text-body-sm text-on-surface">
                <span className="font-mono text-mono-xs uppercase text-warning">{t('ai.notConfigured')}</span>
                <p className="mt-1">
                  {t('ai.notConfiguredDetail')}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {error ? <ErrorState error={error} compact /> : null}

      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-label={t('ai.conversationLabel')}
        className="flex min-h-[360px] flex-1 flex-col gap-gutter-md overflow-y-auto rounded-sm border border-border bg-surface p-gutter-md"
      >
        {messages.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-gutter-md text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-xs border border-ai-accent/50 bg-ai-tint">
              <Sparkles className="h-5 w-5 text-ai-accent" aria-hidden="true" />
            </div>
            <div>
              <p className="font-title text-title-sm text-on-surface">{t('ai.askMarket')}</p>
              <p className="mx-auto mt-1 max-w-md font-body text-body-sm text-text-secondary">
                {t('ai.askMarketDetail')}
              </p>
            </div>
            <div className="grid w-full max-w-2xl grid-cols-1 gap-gutter-sm md:grid-cols-2">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => submit(suggestion)}
                  disabled={disabled}
                  className="rounded-xs border border-border bg-canvas px-gutter-sm py-2 text-left font-body text-body-sm text-text-secondary transition-state hover:border-ai-accent hover:text-on-surface disabled:opacity-50"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((entry) =>
            entry.pending ? <PendingBubble key={entry.id} text={t('ai.consultingData')} /> : <ChatBubble key={entry.id} entry={entry} t={t} />,
          )
        )}
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit(input);
        }}
        className="flex items-end gap-gutter-sm rounded-sm border border-border bg-surface p-gutter-sm"
      >
        <label htmlFor="agent-input" className="sr-only">
          {t('ai.inputLabel')}
        </label>
        <textarea
          id="agent-input"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              submit(input);
            }
          }}
          rows={2}
          maxLength={2_000}
          disabled={disabled}
          placeholder={
            configured === false
              ? t('ai.placeholderDisabled')
              : t('ai.placeholder')
          }
          className="min-h-[44px] flex-1 resize-none bg-transparent font-body text-body-sm text-on-surface placeholder:text-text-muted focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={disabled || input.trim().length < 2}
          aria-label={t('ai.send')}
          className="inline-flex items-center gap-1 rounded-xs border border-ai-accent bg-ai-tint px-gutter-sm py-1.5 font-mono text-mono-xs text-on-ai-tint transition-state hover:border-ai-accent/80 disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          {pending ? t('ai.analyzing') : t('ai.send')}
        </button>
      </form>

      <p className="font-mono text-mono-xs text-text-muted">
        {status.data?.data.disclaimer ?? t('ai.disclaimer')}
      </p>
    </div>
  );
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  return text
    .split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)
    .filter(Boolean)
    .map((part, index) => {
      const key = `${keyPrefix}-${index}`;
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={key} className="font-semibold">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('*') && part.endsWith('*')) {
        return (
          <em key={key} className="italic text-text-secondary">
            {part.slice(1, -1)}
          </em>
        );
      }
      return part;
    });
}

function RichText({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-1 font-body text-body-md leading-relaxed text-on-surface">
      {text.split('\n').map((line, index) => {
        const bullet = line.match(/^(\s*)[-•]\s+(.*)$/);
        if (bullet) {
          const level = Math.min(Math.floor(bullet[1].length / 2), 2);
          return (
            <div
              key={index}
              className={`flex gap-2 ${level === 2 ? 'pl-8' : level === 1 ? 'pl-4' : ''}`}
            >
              <span className="text-ai-accent" aria-hidden="true">
                •
              </span>
              <span>{renderInline(bullet[2], `line-${index}`)}</span>
            </div>
          );
        }

        const heading = line.match(/^#{1,6}\s+(.*)$/);
        if (heading) {
          return (
            <p key={index} className="font-title text-title-sm text-on-surface">
              {renderInline(heading[1], `line-${index}`)}
            </p>
          );
        }

        if (!line.trim()) return <div key={index} className="h-1" aria-hidden="true" />;

        return <p key={index}>{renderInline(line, `line-${index}`)}</p>;
      })}
    </div>
  );
}

function ChatBubble({ entry, t }: { entry: ChatEntry; t: (k: any, v?: any) => string }) {
  if (entry.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-sm border border-primary/40 bg-primary-tint px-gutter-sm py-2 font-body text-body-md text-on-primary-container">
          {entry.content}
        </div>
      </div>
    );
  }

  const answer = entry.answer;

  return (
    <article aria-label={t('ai.analystResponse')} className="flex max-w-[95%] flex-col gap-gutter-sm self-start">
      {answer ? <AnswerMeta answer={answer} /> : null}
      <div className="rounded-sm border border-border bg-canvas px-gutter-md py-gutter-sm">
        <RichText text={entry.content} />
      </div>
      {answer ? <AnswerDetails answer={answer} t={t} /> : null}
    </article>
  );
}

function AnswerMeta({ answer }: { answer: AgentAnswer }) {
  return (
    <div className="flex flex-wrap items-center gap-gutter-sm font-mono text-mono-xs text-text-secondary">
      <span className="inline-flex items-center gap-1 text-ai-accent">
        <Sparkles className="h-3 w-3" aria-hidden="true" />
        AI ANALYST
      </span>
      <span>{answer.model}</span>
      <span>{formatTime(answer.generatedAt)}</span>
    </div>
  );
}

function AnswerDetails({ answer, t }: { answer: AgentAnswer; t: (k: any, v?: any) => string }) {
  return (
    <div className="flex flex-col gap-gutter-sm">
      {answer.warnings.length ? (
        <div className="flex items-start gap-1 rounded-xs border border-warning/40 bg-warning-tint px-gutter-sm py-1 font-mono text-mono-xs text-warning">
          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{answer.warnings.join(' • ')}</span>
        </div>
      ) : null}

      {answer.citations.length ? (
        <div className="flex flex-wrap items-center gap-1">
          <span className="font-mono text-mono-xs uppercase text-text-muted">{t('ai.sources')}</span>
          {answer.citations.map((citation) => (
            <span
              key={`${citation.source}-${citation.label}-${citation.asOf}`}
              title={citation.asOf}
              className="rounded-xs border border-border bg-surface px-1.5 py-0.5 font-mono text-mono-xs text-text-secondary"
            >
              {citation.label} • {SOURCE_LABEL[citation.source] ?? citation.source} • {formatTime(citation.asOf)}
            </span>
          ))}
        </div>
      ) : null}

      {answer.tools.length ? <ToolTrace traces={answer.tools} t={t} /> : null}

      <p className="font-mono text-mono-xs text-text-muted">{answer.disclaimer}</p>
    </div>
  );
}

function ToolTrace({ traces, t }: { traces: AgentToolTrace[]; t: (k: any, v?: any) => string }) {
  return (
    <details className="rounded-xs border border-border bg-surface">
      <summary className="flex cursor-pointer items-center gap-1 px-gutter-sm py-1 font-mono text-mono-xs text-text-secondary">
        <Wrench className="h-3 w-3" aria-hidden="true" />
        {t('ai.toolsUsed', { count: traces.length })}
      </summary>
      <ul className="flex flex-col gap-1 border-t border-border px-gutter-sm py-1">
        {traces.map((trace, index) => (
          <li key={`${trace.name}-${index}`} className="font-mono text-mono-xs">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className={trace.ok ? 'text-positive' : 'text-negative-text'}>
                {trace.ok ? 'OK' : 'ERROR'}
              </span>
              <span className="text-on-surface">{trace.name.replaceAll('_', ' ')}</span>
              <span className="text-text-muted">{trace.durationMs} ms</span>
            </div>
            <p className="text-text-secondary">{trace.summary}</p>
          </li>
        ))}
      </ul>
    </details>
  );
}

function PendingBubble({ text }: { text: string }) {
  return (
    <div role="status" className="flex max-w-[95%] flex-col gap-1 self-start">
      <span className="font-mono text-mono-xs text-text-secondary">{text}</span>
      <Skeleton className="h-16 w-full" />
    </div>
  );
}
