import { sql } from 'drizzle-orm';
import { check, foreignKey, pgEnum, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

import { userAccounts } from './user-account.js';

export const botIdentityKind = pgEnum('bot_identity_kind', ['MASTER', 'OWN']);

export const botIdentities = pgTable(
  'bot_identities',
  {
    id: text('id').primaryKey(),
    kind: botIdentityKind('kind').notNull(),
    ownerUserAccountId: text('owner_user_account_id').references(() => userAccounts.id, {
      onDelete: 'cascade',
    }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (table) => [
    check(
      'bot_identities_owner_kind_ck',
      sql`(${table.kind} = 'MASTER' AND ${table.ownerUserAccountId} IS NULL) OR
          (${table.kind} = 'OWN' AND ${table.ownerUserAccountId} IS NOT NULL)`,
    ),
    foreignKey({\n      name: 'bot_identities_owner_user_account_fk',\n      columns: [table.ownerUserAccountId],\n      foreignColumns: [userAccounts.id],\n    }).onDelete('cascade'),\n    uniqueIndex('bot_identities_id_owner_uq').on(table.id, table.ownerUserAccountId),
    uniqueIndex('bot_identities_master_singleton_uq').on(table.kind).where(sql`${table.kind} = 'MASTER'`),
    uniqueIndex('bot_identities_owner_uq').on(table.ownerUserAccountId).where(sql`${table.kind} = 'OWN'`),
  ],
);
