import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAgentStatus, sendAgentMessage } from '../api/agent.js';
import { ApiError } from '../api/client.js';
import type { AgentAnswer, AgentStatus } from '../api/types.js';
import { AIAnalystView } from '../components/views/AIAnalystView.js';
import { I18nProvider } from '../i18n/I18nProvider.js';

vi.mock('../api/agent.js', () => ({
  getAgentStatus: vi.fn(),
  sendAgentMessage: vi.fn(),
}));

const status: AgentStatus = {
  configured: true,
  model: 'llama-3.3-70b-versatile',
  language: 'es',
  tools: ['get_market_overview', 'get_top_opportunities', 'get_volume_anomalies'],
  maxToolRounds: 4,
  disclaimer: 'Este analista es informativo y no constituye asesoramiento financiero.',
};

const answer: AgentAnswer = {
  conversationId: '11111111-1111-4111-8111-111111111111',
  message: {
    role: 'assistant',
    content: 'BTC muestra un volumen anómalo respecto a su media de 30 días.',
  },
  citations: [
    {
      label: 'Visión de mercado',
      source: 'coinmarketcap',
      asOf: '2026-11-23T12:00:00.000Z',
      symbols: ['BTC'],
    },
  ],
  tools: [
    {
      name: 'get_volume_anomalies',
      arguments: { limit: 5 },
      ok: true,
      durationMs: 42,
      summary: '2 anomalías detectadas',
    },
  ],
  model: 'llama-3.3-70b-versatile',
  language: 'es',
  generatedAt: '2026-11-23T12:00:01.000Z',
  warnings: ['Datos servidos desde caché'],
  disclaimer: 'No es asesoramiento financiero.',
};

const SUGGESTION = 'Which assets show unusual volume right now?';

function renderView(contextSymbol: string | null = null) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <I18nProvider>
      <QueryClientProvider client={queryClient}>
        <AIAnalystView contextSymbol={contextSymbol} />
      </QueryClientProvider>
    </I18nProvider>,
  );
}

describe('AIAnalystView', () => {
  beforeEach(() => {
    localStorage.setItem('moneda-lang', 'en');
    vi.mocked(getAgentStatus).mockReset();
    vi.mocked(sendAgentMessage).mockReset();
    vi.mocked(getAgentStatus).mockResolvedValue({ data: status });
    vi.mocked(sendAgentMessage).mockResolvedValue({ data: answer });
  });

  it('shows the agent status and suggested prompts', async () => {
    renderView();

    expect(await screen.findByText(/Groq online/i)).toBeInTheDocument();
    expect(screen.getByRole('log', { name: /Conversation with the analyst/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: SUGGESTION })).toBeInTheDocument();
  });

  it('sends a suggested question and renders the grounded answer', async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(await screen.findByRole('button', { name: SUGGESTION }));

    expect(await screen.findByText(answer.message.content)).toBeInTheDocument();
    expect(screen.getByText(/Visión de mercado/)).toBeInTheDocument();
    expect(screen.getByText(/Tools consulted \(1\)/)).toBeInTheDocument();
    expect(screen.getByText(/2 anomalías detectadas/)).toBeInTheDocument();
    expect(screen.getByText(/Datos servidos desde caché/)).toBeInTheDocument();
    expect(screen.getByText(/No es asesoramiento financiero/)).toBeInTheDocument();

    expect(sendAgentMessage).toHaveBeenCalledWith(expect.objectContaining({
      message: SUGGESTION,
      history: [],
      conversationId: undefined,
    }));
  });

  it('sends conversation history and the conversation id on follow-ups', async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(await screen.findByRole('button', { name: SUGGESTION }));
    await screen.findByText(answer.message.content);

    await user.type(screen.getByLabelText(/Type your question/i), 'And ETH?');
    await user.keyboard('{Enter}');

    await waitFor(() => expect(sendAgentMessage).toHaveBeenCalledTimes(2));
    expect(vi.mocked(sendAgentMessage).mock.calls[1][0]).toEqual(expect.objectContaining({
      message: 'And ETH?',
      history: [
        { role: 'user', content: SUGGESTION },
        { role: 'assistant', content: answer.message.content },
      ],
      conversationId: answer.conversationId,
    }));
  });

  it('renders lightweight markdown instead of raw asterisks', async () => {
    const user = userEvent.setup();
    vi.mocked(sendAgentMessage).mockResolvedValue({
      data: {
        ...answer,
        message: {
          role: 'assistant',
          content: '- **BTC**: volumen alto\n- *ETH*: riesgo medio',
        },
      },
    });
    renderView();

    await user.click(await screen.findByRole('button', { name: SUGGESTION }));

    expect((await screen.findByText('BTC')).tagName).toBe('STRONG');
    expect(screen.getByText('ETH').tagName).toBe('EM');
    expect(screen.getByText(/volumen alto/)).toBeInTheDocument();
    expect(screen.queryByText(/\*\*BTC\*\*/)).not.toBeInTheDocument();
  });

  it('disables the composer when the backend has no Groq key', async () => {
    vi.mocked(getAgentStatus).mockResolvedValue({ data: { ...status, configured: false } });
    renderView();

    expect(await screen.findByText(/Agent not configured/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Type your question/i)).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    expect(screen.getByRole('button', { name: SUGGESTION })).toBeDisabled();
  });

  it('surfaces chat failures without leaving a pending bubble', async () => {
    const user = userEvent.setup();
    vi.mocked(sendAgentMessage).mockRejectedValue(
      new ApiError(503, {
        code: 'AGENT_NOT_CONFIGURED',
        message: 'GROQ_API_KEY is not configured; the AI analyst is disabled',
        requestId: null,
        timestamp: '2026-11-23T12:00:00.000Z',
        path: '/api/agent/chat',
      }),
    );
    renderView();

    await user.click(await screen.findByRole('button', { name: SUGGESTION }));

    expect(await screen.findByRole('alert')).toHaveTextContent('AGENT_NOT_CONFIGURED');
    expect(screen.queryByText(/Consulting market data/)).not.toBeInTheDocument();
  });
});
