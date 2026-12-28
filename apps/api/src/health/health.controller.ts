import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import type { HealthStatus } from '@bot-cloud/contracts';

export class HealthRuntimeState {
  private ready = false;

  setReady(ready: boolean): void {
    this.ready = ready;
  }

  isReady(): boolean {
    return this.ready;
  }
}

@Controller('health')
export class HealthController {
  constructor(private readonly runtimeState: HealthRuntimeState) {}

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
