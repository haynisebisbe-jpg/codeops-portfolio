
import {
  Injectable,
  Logger,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';

@Injectable()
export class TimingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(TimingInterceptor.name);

  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    const start = Date.now();

    const request = context.switchToHttp().getRequest<{
      method: string;
      originalUrl: string;
    }>();

    this.logger.log(`Request started: ${request.method} ${request.originalUrl}`);

    return next.handle().pipe(
      tap(() => {
        const duration = Date.now() - start;
        this.logger.log(`Request completed in ${duration}ms`);
      }),
    );
  }
}
