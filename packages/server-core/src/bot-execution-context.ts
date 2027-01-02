import type { BotKind, BotOutboundSender, ProviderIdentity } from '@bot-cloud/contracts';

export interface BotExecutionContext {
  readonly botId: string;
  readonly botKind: BotKind;
  readonly chatJid: string;
  readonly isGroup: boolean;
  readonly sender: ProviderIdentity;
  readonly participantIdentity?: ProviderIdentity;
  readonly userAccountId?: string;
  readonly isPlatformOwner?: boolean;
  readonly outboundSender: BotOutboundSender;
}

export function createBotExecutionContext(input: BotExecutionContext): BotExecutionContext {
  if (!input.botId.trim()) {
    throw new Error('botId is required for BotExecutionContext.');
  }
  if (input.outboundSender.botId !== input.botId) {
    throw new Error(
      `Cross-bot sender mismatch: context botId "${input.botId}" cannot use sender bound to "${input.outboundSender.botId}".`,
    );
  }
  if (input.isGroup && !input.participantIdentity) {
    throw new Error('participantIdentity is required for group BotExecutionContext.');
  }

  return Object.freeze({ ...input });
}
