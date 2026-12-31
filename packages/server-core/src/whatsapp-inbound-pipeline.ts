import type { BotCloudRole, ProviderIdentity, SupportedLocale } from '@bot-cloud/contracts';

import { resolveInitialInteraction, resolveSenderRole, type InitialInteraction } from './index.js';

export interface InboundPipelineMessage<TContent> {
  readonly providerMessageId: string;
  readonly sender: ProviderIdentity;
  readonly chatJid?: string;
  readonly isGroup?: boolean;
  readonly content: TContent;
  readonly receivedAt: Date;
}

export interface InboundSenderState {
  readonly savedLocale?: SupportedLocale;
  readonly isAlreadyEnrolled: boolean;
}

export interface InboundPipelineDependencies<TContent> {
  readonly getRegisteredOwnerIdentities: () => Promise<readonly ProviderIdentity[]>;
  readonly getSenderState: (sender: ProviderIdentity, role: BotCloudRole) => Promise<InboundSenderState>;
  readonly dispatch: (
    interaction: InitialInteraction,
    message: {
      readonly providerMessageId: string;
      readonly sender: ProviderIdentity;
      readonly chatJid?: string;
      readonly isGroup?: boolean;
      readonly content: TContent;
      readonly receivedAt: Date;
    },
  ) => Promise<void>;
  readonly maxRememberedMessageIds?: number;
}

/**
 * Resolves and dispatches one inbound message without storing its content.
 * Only message identifiers are retained briefly in a bounded in-memory set
 * to suppress duplicate delivery from the transport.
 */
export class WhatsAppInboundPipeline<TContent> {
  private readonly seenMessageIds = new Set<string>();
  private readonly pendingMessageIds = new Set<string>();
  private readonly maxRememberedMessageIds: number;

  constructor(private readonly dependencies: InboundPipelineDependencies<TContent>) {
    const maxRememberedMessageIds = dependencies.maxRememberedMessageIds ?? 10_000;
    if (!Number.isSafeInteger(maxRememberedMessageIds) || maxRememberedMessageIds < 1) {
      throw new Error('Maximum remembered inbound message IDs must be a positive safe integer.');
    }
    this.maxRememberedMessageIds = maxRememberedMessageIds;
  }

  async handle(message: InboundPipelineMessage<TContent>): Promise<{
    readonly status: 'dispatched' | 'duplicate';
    readonly interaction?: InitialInteraction;
  }> {
    const deduplicationKey = JSON.stringify([
      message.sender.provider,
      message.sender.kind,
      message.sender.value,
      message.chatJid ?? '',
      message.providerMessageId,
    ]);

    if (this.seenMessageIds.has(deduplicationKey) || this.pendingMessageIds.has(deduplicationKey)) {
      return { status: 'duplicate' };
    }

    this.pendingMessageIds.add(deduplicationKey);
    try {
      const ownerIdentities = await this.dependencies.getRegisteredOwnerIdentities();
      const { role } = resolveSenderRole(message.sender, ownerIdentities);
      const senderState = await this.dependencies.getSenderState(message.sender, role);
      const interaction = resolveInitialInteraction(
        message.sender,
        ownerIdentities,
        senderState.savedLocale,
        senderState.isAlreadyEnrolled,
      );

      await this.dependencies.dispatch(interaction, {
        providerMessageId: message.providerMessageId,
        sender: message.sender,
        ...(message.chatJid ? { chatJid: message.chatJid } : {}),
        ...(message.isGroup !== undefined ? { isGroup: message.isGroup } : {}),
        content: message.content,
        receivedAt: message.receivedAt,
      });

      this.rememberMessageId(deduplicationKey);
      return { status: 'dispatched', interaction };
    } catch (error) {
      // Once an inbound event has been accepted for processing, never replay it
      // after a failed dispatch. Duplicate suppression remains bounded and
      // process-local; no durable inbound receipt is created.
      this.rememberMessageId(deduplicationKey);
      throw error;
    } finally {
      this.pendingMessageIds.delete(deduplicationKey);
    }
  }

  private rememberMessageId(key: string): void {
    this.seenMessageIds.add(key);
    if (this.seenMessageIds.size > this.maxRememberedMessageIds) {
      const oldest = this.seenMessageIds.values().next().value;
      if (oldest !== undefined) this.seenMessageIds.delete(oldest);
    }
  }
}
