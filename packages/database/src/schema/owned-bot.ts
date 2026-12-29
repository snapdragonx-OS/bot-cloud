import { sql } from 'drizzle-orm';
import { foreignKey, index, integer, pgEnum, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

import { botIdentities } from './bot-identity.js';

export const ownedBotConnectionStatus = pgEnum('owned_bot_connection_status', ['PAIRING', 'CONNECTED', 'DISCONNECTED']);

export const ownedBotConnection = pgTable(
  'owned_bot_connections',
  {
    id: text('id').primaryKey(),
    userAccountId: text('user_account_id').notNull(),
    phoneNumber: text('phone_number'),
    status: ownedBotConnectionStatus('status').notNull(),
    lifecycleVersion: integer('lifecycle_version').notNull().default(0),
    providerIdentityProvider: text('provider_identity_provider'),
    providerIdentityKind: text('provider_identity_kind'),
    providerIdentityValue: text('provider_identity_value'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
    disconnectedAt: timestamp('disconnected_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    foreignKey({
      name: 'owned_bot_connections_identity_owner_fk',
      columns: [table.id, table.userAccountId],
      foreignColumns: [botIdentities.id, botIdentities.ownerUserAccountId],
    }).onDelete('cascade'),
    uniqueIndex('owned_bot_connections_user_account_id_uq').on(table.userAccountId),
    uniqueIndex('owned_bot_connections_active_phone_number_uq')
      .on(table.phoneNumber)
      .where(sql`${table.status} <> 'DISCONNECTED'`),
    index('owned_bot_connections_status_idx').on(table.status),
  ],
);
