import { Module } from '@nestjs/common';
import { loadRuntimeEnvironment } from '@bot-cloud/config';

import { AiRuntimeService } from './ai/ai-runtime.service.js';
import { HealthController } from './health/health.controller.js';
import { HealthRuntimeState } from './health/health-runtime.state.js';
import { WhatsAppRuntimeService } from './whatsapp/runtime/whatsapp-runtime.service.js';

@Module({
  controllers: [HealthController],
  providers: [
    HealthRuntimeState,
    {
      provide: AiRuntimeService,
      useFactory: () => new AiRuntimeService(loadRuntimeEnvironment()),
    },
    {
      provide: WhatsAppRuntimeService,
      inject: [HealthRuntimeState, AiRuntimeService],
      useFactory: (healthState: HealthRuntimeState, aiRuntime: AiRuntimeService) =>
        new WhatsAppRuntimeService(loadRuntimeEnvironment(), healthState, aiRuntime),
    },
  ],
  exports: [AiRuntimeService],
})
export class AppModule {}
