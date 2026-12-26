import type {
  GroupFeatureAccessPolicy,
  GroupMetadataProvider,
  GroupRole,
  ProviderIdentity,
} from '@bot-cloud/contracts';

import type { BotExecutionContext } from './bot-execution-context.js';

export class GroupAuthorizationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GroupAuthorizationError';
  }
}

export interface GroupAuthorizedContext {
  readonly executionContext: BotExecutionContext;
  readonly groupJid: string;
  readonly participantIdentity: ProviderIdentity;
  readonly role: GroupRole;
}

export interface GroupFeatureDefinition<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly accessPolicy: GroupFeatureAccessPolicy;
  readonly execute: (input: TInput, context: GroupAuthorizedContext) => Promise<TOutput>;
}

/**
 * Centralized group role recognition and per-feature authorization.
 * Always queries live GroupMetadataProvider; never trusts user-supplied role claims.
 */
export class GroupAuthorizationService {
  constructor(private readonly metadataProvider: GroupMetadataProvider) {}

  async resolveParticipantRole(context: BotExecutionContext): Promise<GroupRole> {
    if (!context.isGroup || !context.chatJid.endsWith('@g.us')) {
      throw new GroupAuthorizationError('Invalid group context.');
    }
    if (!context.participantIdentity) {
      throw new GroupAuthorizationError('Missing group participant identity.');
    }

    let participants;
    try {
      participants = await this.metadataProvider.getGroupParticipants(context.botId, context.chatJid);
    } catch {
      throw new GroupAuthorizationError('Group metadata is unavailable.');
    }

    const match = participants.find(
      (p) =>
        p.identity.provider === context.participantIdentity!.provider &&
        p.identity.kind === context.participantIdentity!.kind &&
        p.identity.value === context.participantIdentity!.value,
    );

    if (!match) {
      throw new GroupAuthorizationError('Sender is not a verified participant of this group.');
    }

    return match.isAdmin ? 'ADMIN' : 'MEMBER';
  }

  async authorize(
    context: BotExecutionContext,
    accessPolicy: GroupFeatureAccessPolicy,
  ): Promise<GroupAuthorizedContext> {
    const role = await this.resolveParticipantRole(context);

    if (accessPolicy === 'ADMIN_ONLY' && role !== 'ADMIN') {
      throw new GroupAuthorizationError('This feature is restricted to WhatsApp group administrators.');
    }

    return {
      executionContext: context,
      groupJid: context.chatJid,
      participantIdentity: context.participantIdentity!,
      role,
    };
  }
}

/**
 * Centralized registry for group features. Every feature must declare an explicit
 * accessPolicy ('ADMIN_ONLY' | 'ALL_MEMBERS') and is authorized before execution.
 */
export class GroupFeatureRegistry {
  private readonly features = new Map<string, GroupFeatureDefinition<unknown, unknown>>();

  register<TInput, TOutput>(feature: GroupFeatureDefinition<TInput, TOutput>): void {
    if (!feature.name.trim()) {
      throw new Error('Group feature name is required.');
    }
    if (this.features.has(feature.name)) {
      throw new Error(`Group feature "${feature.name}" is already registered.`);
    }
    this.features.set(feature.name, feature as GroupFeatureDefinition<unknown, unknown>);
  }

  getAccessPolicy(name: string): GroupFeatureAccessPolicy | undefined {
    return this.features.get(name)?.accessPolicy;
  }

  listFeatures(): readonly { readonly name: string; readonly accessPolicy: GroupFeatureAccessPolicy }[] {
    return [...this.features.values()].map((f) => ({ name: f.name, accessPolicy: f.accessPolicy }));
  }

  async execute<TInput = unknown, TOutput = unknown>(
    name: string,
    input: TInput,
    context: BotExecutionContext,
    authorizationService: GroupAuthorizationService,
  ): Promise<TOutput> {
    const feature = this.features.get(name);
    if (!feature) {
      throw new Error(`Group feature "${name}" is not registered.`);
    }

    const authorized = await authorizationService.authorize(context, feature.accessPolicy);
    return (await feature.execute(input, authorized)) as TOutput;
  }
}
