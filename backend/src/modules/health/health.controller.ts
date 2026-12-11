import { Controller, Get, HttpCode, HttpStatus } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
import { PrismaService } from '../../prisma/prisma.service';

@Controller('health')
export class HealthController {
  private readonly startupTime = Date.now();

  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Public()
  @HttpCode(HttpStatus.OK)
  async check() {
    const started = Date.now();
    let database: 'UP' | 'DOWN' = 'UP';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      database = 'DOWN';
    }
    // Public endpoint: report status only, no runtime details.
    return {
      status: database === 'UP' ? 'healthy' : 'degraded',
      database,
      latencyMs: Date.now() - started,
      uptimeSeconds: Math.floor((Date.now() - this.startupTime) / 1000),
    };
  }
}
