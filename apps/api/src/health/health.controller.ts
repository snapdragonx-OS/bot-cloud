import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import type { HealthStatus } from '@bot-cloud/contracts';

import { HealthRuntimeState } from './health-runtime.state.js';

@Controller('health')
export class HealthController {
  constructor(@Inject(HealthRuntimeState) private readonly runtimeState: HealthRuntimeState) {}

  @Get('live')
  live(): HealthStatus {
    return { status: 'ok', service: 'api', timestamp: new Date().toISOString() };
  }

  @Get('ready')
  ready(): HealthStatus {
    if (!this.runtimeState.isReady()) {
      throw new ServiceUnavailableException({
        status: 'not_ready',
        service: 'api',
        timestamp: new Date().toISOString(),
      });
    }

    return { status: 'ok', service: 'api', timestamp: new Date().toISOString() };
  }
}
