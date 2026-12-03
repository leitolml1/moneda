import { Controller, Get, Post, Body, UseGuards, Req } from '@nestjs/common';
import { ApiOperation, ApiTags, ApiBody } from '@nestjs/swagger';
import { z } from 'zod';
import { AuthService } from './auth.service.js';
import { OptionalAuthGuard } from './optional-auth.guard.js';

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

type RegisterInput = z.infer<typeof registerSchema>;
type LoginInput = z.infer<typeof loginSchema>;

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a new user' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['email', 'password'],
      properties: {
        email: { type: 'string', example: 'usuario@ejemplo.com' },
        password: { type: 'string', example: 'password123' },
      },
    },
  })
  async register(@Body({ schema: registerSchema }) body: RegisterInput) {
    return { data: await this.auth.register(body) };
  }

  @Post('login')
  @ApiOperation({ summary: 'Login and receive a JWT token' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['email', 'password'],
      properties: {
        email: { type: 'string', example: 'usuario@ejemplo.com' },
        password: { type: 'string', example: 'password123' },
      },
    },
  })
  async login(@Body({ schema: loginSchema }) body: LoginInput) {
    return { data: await this.auth.login(body) };
  }

  @Get('me')
  @UseGuards(OptionalAuthGuard)
  @ApiOperation({ summary: 'Get current authenticated user' })
  async me(@Req() req: any) {
    return { data: req.user ?? null };
  }
}
