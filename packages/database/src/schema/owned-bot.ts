import { sql } from 'drizzle-orm';
import { check, foreignKey, index, integer, pgEnum, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

import { botIdentities } from './bot-identity.js';

export const ownedBotConnectionStatus = pgEnum('owned_bot_connection_status', ['PAIRING', 'CONNECTED']);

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
  },
  (table) => [
    check(
      'owned_bot_connections_phone_number_e164_ck',
      sql`(${table.phoneNumber} IS NULL AND ${table.status} = 'PAIRING') OR
          (${table.phoneNumber} IS NOT NULL AND ${table.phoneNumber} ~ '^\\+[1-9][0-9]{7,14}
      name: 'owned_bot_connections_identity_owner_fk',
      columns: [table.id, table.userAccountId],
      foreignColumns: [botIdentities.id, botIdentities.ownerUserAccountId],
    }).onDelete('cascade'),
    uniqueIndex('owned_bot_connections_user_account_id_uq').on(table.userAccountId),
    uniqueIndex('owned_bot_connections_active_phone_number_uq')
      .on(table.phoneNumber)
      .where(sql`${table.phoneNumber} IS NOT NULL`),
    index('owned_bot_connections_status_idx').on(table.status),
  ],
);
)`,
    ),
    check('owned_bot_connections_lifecycle_version_ck', sql`${table.lifecycleVersion} >= 0`),
    check(
      'owned_bot_connections_provider_identity_ck',
      sql`(${table.providerIdentityProvider} IS NULL AND ${table.providerIdentityKind} IS NULL AND ${table.providerIdentityValue} IS NULL) OR
          (${table.providerIdentityProvider} = 'baileys' AND ${table.providerIdentityKind} IN ('jid', 'lid') AND
           ${table.providerIdentityValue} IS NOT NULL AND btrim(${table.providerIdentityValue}) <> '')`,
    ),
    foreignKey({
      name: 'owned_bot_connections_identity_owner_fk',
      columns: [table.id, table.userAccountId],
      foreignColumns: [botIdentities.id, botIdentities.ownerUserAccountId],
    }).onDelete('cascade'),
    uniqueIndex('owned_bot_connections_user_account_id_uq').on(table.userAccountId),
    uniqueIndex('owned_bot_connections_active_phone_number_uq')
      .on(table.phoneNumber)
      .where(sql`${table.phoneNumber} IS NOT NULL`),
    index('owned_bot_connections_status_idx').on(table.status),
  ],
);
