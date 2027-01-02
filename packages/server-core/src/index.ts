import type { BotCloudRole, ProviderIdentity } from '@bot-cloud/contracts';

export interface RoleResolution {
  readonly role: BotCloudRole;
  readonly reason: 'registered-owner-identity-match' | 'non-owner-identity';
}

function sameProviderIdentity(left: ProviderIdentity, right: ProviderIdentity): boolean {
  return left.provider === right.provider && left.kind === right.kind && left.value === right.value;
}

/**
 * Resolve roles only from a previously verified provider identity.
 * A phone-number alias alone must never grant OWNER privileges.
 */
export function resolveSenderRole(
  sender: ProviderIdentity,
  registeredOwnerIdentities: readonly ProviderIdentity[],
): RoleResolution {
  const isOwner = registeredOwnerIdentities.some((owner) => sameProviderIdentity(sender, owner));

  return isOwner
    ? { role: 'OWNER', reason: 'registered-owner-identity-match' }
    : { role: 'USER', reason: 'non-owner-identity' };
}

export interface InMemoryInboundMessage<TContent> {
  readonly providerMessageId: string;
  readonly sender: ProviderIdentity;
  readonly content: TContent;
  readonly receivedAt: Date;
}

/**
 * Keep provider message content scoped to the active request.
 * Callers must not pass this object to a durable queue or logger.
 */
export async function processInboundMessage<TContent, TResult>(
  message: InMemoryInboundMessage<TContent>,
  handler: (content: TContent, sender: ProviderIdentity) => Promise<TResult>,
): Promise<TResult> {
  return handler(message.content, message.sender);
}

export type InitialInteraction =
  | { readonly next: 'SELECT_LOCALE'; readonly role: BotCloudRole }
  | { readonly next: 'OWNER_FLOW'; readonly role: 'OWNER'; readonly locale: 'id' | 'en' }
  | { readonly next: 'USER_FIRST_CONTACT'; readonly role: 'USER'; readonly locale: 'id' | 'en' }
  | { readonly next: 'USER_HOME'; readonly role: 'USER'; readonly locale: 'id' | 'en' };

/**
 * Locale selection is required before entering either role-specific experience.
 * Enrollment persistence is deliberately left to the application/database layer.
 */
export function resolveInitialInteraction(
  sender: ProviderIdentity,
  registeredOwnerIdentities: readonly ProviderIdentity[],
  savedLocale: 'id' | 'en' | undefined,
  isAlreadyEnrolled: boolean,
): InitialInteraction {
  const { role } = resolveSenderRole(sender, registeredOwnerIdentities);

  if (!savedLocale) return { next: 'SELECT_LOCALE', role };
  if (role === 'OWNER') return { next: 'OWNER_FLOW', role, locale: savedLocale };

  return isAlreadyEnrolled
    ? { next: 'USER_HOME', role, locale: savedLocale }
    : { next: 'USER_FIRST_CONTACT', role, locale: savedLocale };
}

export { createBotExecutionContext } from './bot-execution-context.js';
export type { BotExecutionContext } from './bot-execution-context.js';
export {
  GroupAdministrationService,
  GroupAuthorizationError,
  GroupAuthorizationService,
  GroupFeatureRegistry,
} from './group-authorization.js';
export type { GroupAuthorizedContext, GroupFeatureDefinition } from './group-authorization.js';
export { IdentityResolutionService } from './identity-resolution.js';
export type { PersistentUserAccount, ResolvedIdentity, UserIdentityRepository } from './identity-resolution.js';
export { OwnedBotSessionManager } from './owned-bot-session-manager.js';
export type {
  BotSessionAdapter,
  BotSessionStatus,
  ManagedBotSession,
  PairingLifecycleHooks,
  PairingMethod,
  PairingSessionRecord,
  PairingSessionStatus,
} from './owned-bot-session-manager.js';
export { decryptAuthState, encryptAuthState } from './security/auth-state-encryption.js';
export { redactSensitiveValues, safeOperationalErrorText } from './security/redact-sensitive-values.js';
export {
  createSecurityEvent,
  emitSecurityEvent,
  serializeSecurityEvent,
  SECURITY_EVENT_CODES,
} from './security/security-event.js';
export type {
  SecurityEventCode,
  SecurityEventContext,
  SecurityEventInput,
  SecurityEventRecord,
  SecurityEventSeverity,
} from './security/security-event.js';
export type { EncryptedStateEnvelope } from './security/auth-state-encryption.js';
export { AlibabaModelStudioProvider } from './providers/alibaba-model-studio.provider.js';
export type { AlibabaModelStudioProviderOptions } from './providers/alibaba-model-studio.provider.js';
export { AiProviderGateway } from './ai-provider-gateway.js';
export { inspectAiPdfDocument } from './ai-document.js';
export {
  MAX_AI_AUDIO_BYTES,
  MAX_AI_DOCUMENT_BYTES,
  MAX_AI_DOCUMENT_PAGES,
  SUPPORTED_AI_DOCUMENT_MIME_TYPES,
  MAX_AI_VIDEO_BYTES,
  SUPPORTED_AI_AUDIO_FORMATS,
  SUPPORTED_AI_VIDEO_MIME_TYPES,
} from './ai-provider-gateway.js';
export type {
  AiProvider,
  AiProviderContinuationMessage,
  AiProviderImageInput,
  AiProviderVideoInput,
  AiProviderAudioInput,
  AiProviderDocumentInput,
  AiProviderRequest,
  AiProviderResponse,
  AiProviderRoute,
  AiProviderTool,
  AiProviderToolCall,
} from './ai-provider-gateway.js';
export { AiToolOrchestrator } from './ai-tool-orchestrator.js';
export type {
  AiToolExecutionRecord,
  AiToolOrchestrationResult,
  AiToolOrchestratorOptions,
} from './ai-tool-orchestrator.js';
export { ToolConfirmationRequiredError, ToolExecutionRegistry } from './tool-execution-registry.js';
export type {
  AvailableToolDefinition,
  ToolDefinition,
  ToolExecutionContext,
  ToolRiskLevel,
} from './tool-execution-registry.js';
export {
  AiSearchService,
  InMemoryAtomicSearchQuotaStore,
  MAX_GROUP_SEARCH_PER_UTC_DAY,
  getUtcDayKey,
  shouldTriggerSearch,
} from './ai-search.js';
export type {
  ExecuteSearchParams,
  ExecuteSearchResult,
  SearchProvider,
  SearchQuotaResult,
  SearchQuotaStore,
  SearchResultItem,
} from './ai-search.js';

export {
  DEFAULT_IMAGE_MAX_FILE_BYTES,
  IMAGE_TOOLS_MENU,
  LOCAL_IMAGE_TOOLS_MENU,
  ALIBABA_IMAGE_TOOLS_MENU,
  ImageToolProcessor,
  ImageToolsSession,
} from './image-tools.js';
export type {
  ImageAiProvider,
  ImageToolId,
  ImageToolInput,
  ImageToolOutput,
  ImageToolProcessorOptions,
  ImageToolSessionSnapshot,
  ImageToolsSessionState,
} from './image-tools.js';

export { WhatsAppInboundPipeline } from './whatsapp-inbound-pipeline.js';
export type {
  InboundPipelineDependencies,
  InboundPipelineMessage,
  InboundSenderState,
} from './whatsapp-inbound-pipeline.js';

export { OwnedBotService, SharedCapabilityCatalog } from './owned-bot.js';
export type {
  OwnedBotConnectionStatus,
  OwnedBotIdGenerator,
  OwnedBotRecord,
  OwnedBotRepository,
  OwnedBotServiceOptions,
  SharedBotCapability,
} from './owned-bot.js';
