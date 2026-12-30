import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { loadRuntimeEnvironment } from '@bot-cloud/config';
import { createDatabaseClient, DrizzleOutboundDeliveryReceiptRepository } from '@bot-cloud/database';

import { OUTBOUND_RECEIPT_RETENTION_SECONDS } from './worker.constants.js';

@Injectable()
export class OutboundReceiptRetentionService implements OnModuleDestroy {
  private readonly database = createDatabaseClient(loadRuntimeEnvironment().DATABASE_DIRECT_URL);
  private readonly repository = new DrizzleOutboundDeliveryReceiptRepository(this.database.db);

  async cleanupExpired(now: Date = new Date()): Promise<number> {
    const cutoff = new Date(now.getTime() - OUTBOUND_RECEIPT_RETENTION_SECONDS * 1_000);
    return this.repository.deleteExpired(cutoff);
  }

  async onModuleDestroy(): Promise<void> {
    await this.database.close();
  }
}
