import { Injectable, ExecutionContext } from '@nestjs/common';
import { AuthService } from './auth.service.js';

@Injectable()
export class OptionalAuthGuard {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      req.user = null;
      return true;
    }

    const token = authHeader.slice(7);
    try {
      const payload = this.auth.verifyToken(token);
      const user = await this.auth.validateUser(payload.sub);
      req.user = user ?? null;
    } catch {
      req.user = null;
    }

    return true;
  }
}
