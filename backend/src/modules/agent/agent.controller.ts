import { Body, Controller, Get, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { agentChatSchema, type AgentChatBody } from './agent.schemas.js';
import { AgentService } from './agent.service.js';

@ApiTags('agent')
@Controller('agent')
export class AgentController {
  constructor(private readonly agent: AgentService) {}

  @Get('status')
  @ApiOperation({ summary: 'AI analyst configuration and available tools' })
  status() {
    return { data: this.agent.status() };
  }

  @Post('chat')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Ask the AI market analyst a question grounded in tool data' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['message'],
      properties: {
        message: { type: 'string', example: '¿Qué activos muestran volumen anómalo?' },
        contextSymbol: { type: 'string', example: 'SOL' },
        history: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              role: { type: 'string', enum: ['user', 'assistant'] },
              content: { type: 'string' },
            },
          },
        },
      },
    },
  })
  async chat(@Body({ schema: agentChatSchema }) body: AgentChatBody) {
    return { data: await this.agent.chat(body) };
  }
}
