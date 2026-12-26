import { Module } from '@nestjs/common';
import { loadRuntimeEnvironment } from '@bot-cloud/config';

import { AiRuntimeService } from './ai/ai-runtime.service.js';
import { HealthController } from './health/health.controller.js';

@Module({
  controllers: [HealthController],
  providers: [
    {
      provide: AiRuntimeService,
      useFactory: () => new AiRuntimeService(loadRuntimeEnvironment()),
    },
  ],
  exports: [AiRuntimeService],
})
export class AppModule {}
