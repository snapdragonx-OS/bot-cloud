export { ownedBotConnection, ownedBotConnectionStatus } from './schema/owned-bot.js';
export { botIdentities, botIdentityKind } from './schema/bot-identity.js';
export {
  providerIdentityKindEnum,
  supportedLocaleEnum,
  userAccounts,
  userIdentities,
  userRoleEnum,
} from './schema/user-account.js';
export { groupConfigs } from './schema/group-config.js';
export { botAuthStates } from './schema/bot-auth-state.js';
export { privateBotSessions } from './schema/private-bot-session.js';
export { outboundDeliveryReceipts } from './schema/outbound-delivery-receipt.js';
export { pendingOwnBotInteractions } from './schema/pending-own-bot-interaction.js';
export { AI_USAGE_METADATA_RETENTION_DAYS, aiUsageMetadata } from './schema/ai-usage-metadata.js';
export { aiSearchQuotas } from './schema/ai-search-quota.js';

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
export {
  DrizzlePrivateBotSessionRepository,
  type PrivateBotSessionRecord,
} from './repositories/private-bot-session.repository.js';
export {
  DrizzlePendingOwnBotInteractionRepository,
  type PendingOwnBotInteractionAction,
  type PendingOwnBotInteractionRecord,
} from './repositories/pending-own-bot-interaction.repository.js';
export {
  DrizzleOutboundDeliveryReceiptRepository,
  type OutboundDeliveryReceiptRecord,
  type OutboundDeliveryStatus,
  type OutboundMessageType,
} from './repositories/outbound-delivery-receipt.repository.js';
export {
  DrizzleAiUsageMetadataRepository,
  type AiUsageMetadataRecord,
  type AiUsageStatus,
  type RecordAiUsageMetadataInput,
} from './repositories/ai-usage-metadata.repository.js';
export {
  DrizzleAiSearchQuotaRepository,
  MAX_POSTGRES_SEARCH_PER_UTC_DAY,
  type PostgresSearchQuotaResult,
} from './repositories/ai-search-quota.repository.js';
