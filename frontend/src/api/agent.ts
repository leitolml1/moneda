import { get, post } from './client.js';
import type { AgentAnswer, AgentChatRequest, AgentStatus } from './types.js';

export function getAgentStatus(signal?: AbortSignal) {
  return get<{ data: AgentStatus }>('/agent/status', signal);
}

export function sendAgentMessage(body: AgentChatRequest) {
  return post<{ data: AgentAnswer }>('/agent/chat', body);
}
