import { useCallback, useRef, useState } from 'react';
import { sendAgentMessage } from '../api/agent.js';
import type { AgentAnswer, AgentChatMessage } from '../api/types.js';

export interface ChatEntry extends AgentChatMessage {
  id: string;
  pending?: boolean;
  answer?: AgentAnswer;
}

function nextId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function useAgentChat(contextSymbol: string | null) {
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [error, setError] = useState<unknown>(null);
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);

  const send = useCallback(
    async (text: string) => {
      const content = text.trim();
      if (!content || pendingRef.current) return;

      const history: AgentChatMessage[] = messages
        .filter((entry) => !entry.pending)
        .slice(-8)
        .map((entry) => ({ role: entry.role, content: entry.content }));

      const userEntry: ChatEntry = { id: nextId(), role: 'user', content };
      const assistantId = nextId();
      const placeholder: ChatEntry = {
        id: assistantId,
        role: 'assistant',
        content: '',
        pending: true,
      };

      pendingRef.current = true;
      setPending(true);
      setError(null);
      setMessages((current) => [...current, userEntry, placeholder]);

      try {
        const response = await sendAgentMessage({
          message: content,
          history,
          conversationId,
          contextSymbol: contextSymbol ?? undefined,
        });
        const answer = response.data;
        setConversationId(answer.conversationId);
        setMessages((current) =>
          current.map((entry) =>
            entry.id === assistantId
              ? {
                  ...entry,
                  content: answer.message.content,
                  answer,
                  pending: false,
                }
              : entry,
          ),
        );
      } catch (cause) {
        setError(cause);
        setMessages((current) => current.filter((entry) => entry.id !== assistantId));
      } finally {
        pendingRef.current = false;
        setPending(false);
      }
    },
    [contextSymbol, conversationId, messages],
  );

  const reset = useCallback(() => {
    setMessages([]);
    setConversationId(undefined);
    setError(null);
  }, []);

  return { messages, conversationId, pending, error, send, reset };
}
