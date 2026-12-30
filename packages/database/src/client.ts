import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

import { botAuthStates } from './schema/bot-auth-state.js';
import { outboundDeliveryReceipts } from './schema/outbound-delivery-receipt.js';
import { privateBotSessions } from './schema/private-bot-session.js';
import { pendingOwnBotInteractions } from './schema/pending-own-bot-interaction.js';
import { botIdentities, botIdentityKind } from './schema/bot-identity.js';
import { groupConfigs } from './schema/group-config.js';
import { ownedBotConnection, ownedBotConnectionStatus } from './schema/owned-bot.js';
import {
  providerIdentityKindEnum,
  supportedLocaleEnum,
  userAccounts,
  userIdentities,
  userRoleEnum,
} from './schema/user-account.js';

export const databaseSchema = {
  ownedBotConnection,
  ownedBotConnectionStatus,
  botIdentities,
  botIdentityKind,
  userAccounts,
  userIdentities,
  userRoleEnum,
  supportedLocaleEnum,
  providerIdentityKindEnum,
  groupConfigs,
  botAuthStates,
  privateBotSessions,
  outboundDeliveryReceipts,
  pendingOwnBotInteractions,
};

export type AppDatabase = NodePgDatabase<typeof databaseSchema>;

export interface DatabaseHandle {
  readonly db: AppDatabase;
  readonly pool: Pool;
  close(): Promise<void>;
}

export interface DatabasePoolOptions {
  readonly max?: number;
  readonly idleTimeoutMillis?: number;
  readonly connectionTimeoutMillis?: number;
}

/**
 * Creates a pooled node-postgres Drizzle client for API/worker runtime traffic.
 * Call close() on shutdown to drain idle connections gracefully.
 */
export function createDatabaseClient(connectionString: string, options: DatabasePoolOptions = {}): DatabaseHandle {
  const pool = new Pool({
    connectionString,
    max: options.max ?? 10,
    idleTimeoutMillis: options.idleTimeoutMillis ?? 30_000,
    connectionTimeoutMillis: options.connectionTimeoutMillis ?? 10_000,
  });

  const db = drizzle(pool, { schema: databaseSchema });

  return {
    db,
    pool,
    close: async () => {
      await pool.end();
    },
  };
}

/**
 * Creates a runtime database client from environment configuration (prefers pooled DATABASE_URL).
 */
export function createRuntimeDatabaseClient(
  env: { readonly DATABASE_URL?: string },
  options: DatabasePoolOptions = {},
): DatabaseHandle {
  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required to create the runtime database client.');
  }
  return createDatabaseClient(env.DATABASE_URL, options);
}
