import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { loadRuntimeEnvironment } from '@bot-cloud/config';
import { createDatabaseClient, DrizzleOutboundDeliveryReceiptRepository } from '@bot-cloud/database';

import { OUTBOUND_RECEIPT_RETENTION_SECONDS } from './worker.constants.js';

function requireDatabaseDirectUrl(): string {
  const databaseDirectUrl = loadRuntimeEnvironment().DATABASE_DIRECT_URL;
  if (!databaseDirectUrl) {
    throw new Error('DATABASE_DIRECT_URL is required for outbound receipt retention.');
  }
  return databaseDirectUrl;
}

@Injectable()
export class OutboundReceiptRetentionService implements OnModuleDestroy {
  private readonly database = createDatabaseClient(requireDatabaseDirectUrl());
  private readonly repository = new DrizzleOutboundDeliveryReceiptRepository(this.database.db);

  async cleanupExpired(now: Date = new Date()): Promise<number> {
    const cutoff = new Date(now.getTime() - OUTBOUND_RECEIPT_RETENTION_SECONDS * 1_000);
    return this.repository.deleteExpired(cutoff);
  }

  async onModuleDestroy(): Promise<void> {
    await this.database.close();
  }
}
