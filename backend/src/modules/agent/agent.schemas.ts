import { z } from 'zod';

export const agentHistoryMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(4_000),
});

export const agentChatSchema = z.object({
  message: z.string().trim().min(2).max(2_000),
  history: z.array(agentHistoryMessageSchema).max(20).optional(),
  conversationId: z.string().uuid().optional(),
  contextSymbol: z
    .string()
    .trim()
    .min(1)
    .max(20)
    .transform((value) => value.toUpperCase())
    .optional(),
});

export type AgentChatBody = z.infer<typeof agentChatSchema>;
