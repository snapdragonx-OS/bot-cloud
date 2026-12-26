import { Controller, Get } from '@nestjs/common';
import type { HealthStatus } from '@bot-cloud/contracts';

@Controller('health')
export class HealthController {
  @Get('live')
  live(): HealthStatus {
    return { status: 'ok', service: 'api', timestamp: new Date().toISOString() };
  }

  @Get('ready')
  ready(): HealthStatus {
    return { status: 'ok', service: 'api', timestamp: new Date().toISOString() };
  }
}
