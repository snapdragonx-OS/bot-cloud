export { ownedBotConnection, ownedBotConnectionStatus } from './schema/owned-bot.js';\nexport { botIdentities, botIdentityKind } from './schema/bot-identity.js';
export {
  providerIdentityKindEnum,
  supportedLocaleEnum,
  userAccounts,
  userIdentities,
  userRoleEnum,
} from './schema/user-account.js';
export { groupConfigs } from './schema/group-config.js';
export { botAuthStates } from './schema/bot-auth-state.js';

export {
  createDatabaseClient,
  createRuntimeDatabaseClient,
  databaseSchema,
  type AppDatabase,
  type DatabaseHandle,
  type DatabasePoolOptions,
} from './client.js';
export { runDirectMigrations, runMigrations } from './migrate.js';

export type { DatabaseClient } from './repositories/types.js';
export {
  DrizzleOwnedBotRepository,
  isOwnedBotLifecycleConflict,
  OwnedBotLifecycleConflictError,
  type OwnedBotLifecycleConflictReason,
  type OwnedBotRow,
} from './repositories/owned-bot.repository.js';
export { DrizzleUserAccountRepository, type UserAccountRecord } from './repositories/user-account.repository.js';
export { DrizzleGroupConfigRepository, type GroupConfigRecord } from './repositories/group-config.repository.js';
export { DrizzleBotAuthStateRepository, type BotAuthStateRecord } from './repositories/bot-auth-state.repository.js';
