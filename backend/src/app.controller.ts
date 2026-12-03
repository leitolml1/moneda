import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('meta')
@Controller()
export class AppController {
  @Get()
  @ApiOperation({ summary: 'Service information' })
  info() {
    return {
      data: {
        name: 'moneda-api',
        description: 'Crypto Opportunity Agent — market intelligence backend',
        version: '0.1.0',
        documentation: '/docs',
        health: '/health',
      },
    };
  }
}
