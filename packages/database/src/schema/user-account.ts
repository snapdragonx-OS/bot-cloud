import { index, pgEnum, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['OWNER', 'USER']);
export const supportedLocaleEnum = pgEnum('supported_locale', ['id', 'en']);
export const providerIdentityKindEnum = pgEnum('provider_identity_kind', ['jid', 'lid']);

export const userAccounts = pgTable('user_accounts', {
  id: text('id').primaryKey(),
  role: userRoleEnum('role').notNull().default('USER'),
  locale: supportedLocaleEnum('locale'),
  enrolledAt: timestamp('enrolled_at', { withTimezone: true, mode: 'date' }),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
});

export const userIdentities = pgTable(
  'user_identities',
  {
    id: text('id').primaryKey(),
    userAccountId: text('user_account_id')
      .notNull()
      .references(() => userAccounts.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    kind: providerIdentityKindEnum('kind').notNull(),
    value: text('value').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (table) => [
    uniqueIndex('user_identities_provider_kind_value_uq').on(table.provider, table.kind, table.value),
    index('user_identities_user_account_id_idx').on(table.userAccountId),
  ],
);
