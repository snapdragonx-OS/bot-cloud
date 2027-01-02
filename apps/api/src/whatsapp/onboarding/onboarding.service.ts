import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import QRCode from 'qrcode';
import type { proto } from '@whiskeysockets/baileys';
import { downloadMediaMessage } from '@whiskeysockets/baileys';
import type { GroupMentionMedia } from '@bot-cloud/contracts';
import type {
  BotCloudRole,
  BotOutboundSender,
  GroupAdministration,
  ProviderIdentity,
  SupportedLocale,
} from '@bot-cloud/contracts';
import type { UserAccountRecord } from '@bot-cloud/database';
import {
  createBotExecutionContext,
  GroupAuthorizationError,
  type GroupAuthorizationService,
  IdentityResolutionService,
  WhatsAppInboundPipeline,
  resolveInitialInteraction,
  type BotExecutionContext,
  type InitialInteraction,
  type UserIdentityRepository,
} from '@bot-cloud/server-core';

import type { OwnedBotRuntimeService } from '../runtime/owned-bot-runtime.service.js';
import type { InboundWhatsAppMessage } from '../transport/baileys.transport.js';
import { OnboardingPrivateService, type PrivateBotSessionStore } from '../private/private.service.js';
import { OnboardingGroupService, type GroupSettingsStore } from '../group/group.service.js';
import { GroupJoinService, type GroupInviteClient } from '../group/group-join.service.js';
import { GroupCommandRegistry } from '../group/commands/group-command.registry.js';
import type { AiRuntimeService } from '../../ai/ai-runtime.service.js';
import { detectMasterBotGroupMention, MASTER_BOT_ID, type MasterBotAiService } from '../../ai/master-bot-ai.service.js';

export type OnboardingMessenger = BotOutboundSender & {
  sendCopyCode?(to: string, text: string, buttonText: string, copyCode: string): Promise<void>;
};

export interface OwnBotInteractionStore {
  findPending(
    botId: string,
    userAccountId: string,
  ): Promise<
    | {
        readonly action: 'PAIRING_CODE' | 'REVOKE_CONFIRM';
        readonly targetBotId?: string;
      }
    | undefined
  >;
  upsertPending(input: {
    readonly botId: string;
    readonly userAccountId: string;
    readonly action: 'PAIRING_CODE' | 'REVOKE_CONFIRM';
    readonly targetBotId?: string;
  }): Promise<void>;
  deletePending(botId: string, userAccountId: string): Promise<void>;
}

class InMemoryOwnBotInteractionStore implements OwnBotInteractionStore {
  private readonly records = new Map<string, { action: 'PAIRING_CODE' | 'REVOKE_CONFIRM'; targetBotId?: string }>();

  async findPending(botId: string, userAccountId: string) {
    return this.records.get(JSON.stringify([botId, userAccountId]));
  }

  async upsertPending(input: {
    readonly botId: string;
    readonly userAccountId: string;
    readonly action: 'PAIRING_CODE' | 'REVOKE_CONFIRM';
    readonly targetBotId?: string;
  }): Promise<void> {
    this.records.set(JSON.stringify([input.botId, input.userAccountId]), {
      action: input.action,
      ...(input.targetBotId ? { targetBotId: input.targetBotId } : {}),
    });
  }

  async deletePending(botId: string, userAccountId: string): Promise<void> {
    this.records.delete(JSON.stringify([botId, userAccountId]));
  }
}

export interface OnboardingUserAccountRepository extends UserIdentityRepository {
  createWithIdentity(input: {
    readonly id: string;
    readonly identityId: string;
    readonly identity: ProviderIdentity;
    readonly role?: BotCloudRole;
    readonly locale?: SupportedLocale;
    readonly now?: Date;
  }): Promise<UserAccountRecord>;
  updateLocale(userAccountId: string, locale: SupportedLocale, now?: Date): Promise<void>;
  markEnrolled(userAccountId: string, now?: Date): Promise<void>;
}

function extractNativeFlowResponseId(message: proto.IMessage): string {
  const paramsJson = message.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson;
  if (paramsJson) {
    try {
      const params = JSON.parse(paramsJson) as { id?: unknown; selectedRowId?: unknown; selectedRowID?: unknown };
      const value = params.id ?? params.selectedRowId ?? params.selectedRowID;
      if (typeof value === 'string') return value.trim();
    } catch {
      return '';
    }
  }
  return '';
}

function readText(message: proto.IMessage): string {
  return (
    message.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson
      ? extractNativeFlowResponseId(message)
      : (message.conversation ??
        message.extendedTextMessage?.text ??
        message.buttonsResponseMessage?.selectedButtonId ??
        message.templateButtonReplyMessage?.selectedId ??
        message.listResponseMessage?.singleSelectReply?.selectedRowId ??
        '')
  ).trim();
}

function hasSupportedTextInteraction(message: proto.IMessage): boolean {
  return Boolean(
    message.conversation?.trim() ||
    message.extendedTextMessage?.text?.trim() ||
    message.buttonsResponseMessage?.selectedButtonId?.trim() ||
    message.templateButtonReplyMessage?.selectedId?.trim() ||
    message.listResponseMessage?.singleSelectReply?.selectedRowId?.trim() ||
    Boolean(extractNativeFlowResponseId(message)),
  );
}

function unsupportedMessage(messageType: string, locale?: SupportedLocale): string {
  return locale === 'id'
    ? `Pesan ${messageType} diterima, tetapi belum dapat diproses pada tahap ini.`
    : `Received ${messageType} message; processing this type is not enabled in the current test scope.`;
}

function describeInboundMessageType(message: proto.IMessage): string {
  const types: readonly [keyof proto.IMessage, string][] = [
    ['imageMessage', 'image'],
    ['videoMessage', 'video'],
    ['audioMessage', 'audio'],
    ['documentMessage', 'document'],
    ['locationMessage', 'location'],
    ['liveLocationMessage', 'live location'],
    ['contactMessage', 'contact'],
    ['contactsArrayMessage', 'contacts'],
    ['stickerMessage', 'sticker'],
    ['reactionMessage', 'reaction'],
    ['pollCreationMessage', 'poll'],
    ['pollUpdateMessage', 'poll update'],
    ['productMessage', 'product'],
    ['orderMessage', 'order'],
    ['eventMessage', 'event'],
  ];
  return types.find(([key]) => Boolean(message[key]))?.[1] ?? 'unsupported';
}

function parseLocale(input: string): SupportedLocale | undefined {
  const value = input.trim().toLowerCase();
  if (value === 'locale:id') return 'id';
  if (value === 'locale:en') return 'en';
  return undefined;
}

function parseOption(input: string): string | undefined {
  const match = input
    .trim()
    .toUpperCase()
    .match(/^OPTION:(BOT_PRIVATE|BOT_GRUP|OWN_BOT|CHAT_OWNER)$/);
  return match?.[1];
}

/**
 * Live onboarding orchestration backed by persistent PostgreSQL user_accounts / user_identities.
 */
export class WhatsAppOnboardingService {
  private readonly logger = new Logger(WhatsAppOnboardingService.name);
  private readonly ownerIdentities: readonly ProviderIdentity[];
  private readonly pipeline: WhatsAppInboundPipeline<proto.IMessage>;
  private readonly mediaDownloaders = new Map<string, () => Promise<Buffer>>();
  private readonly seenGroupMessageIds = new Set<string>();
  private readonly pendingGroupMessageIds = new Set<string>();
  private readonly pairingRecipients = new Map<string, string>();
  private readonly pendingJoinRequests = new Map<
    string,
    { readonly botIdentity: 'master-bot' | 'own-bot'; readonly ownBotId?: string }
  >();
  private readonly ownBotInteractionStore: OwnBotInteractionStore;
  private readonly privateService: OnboardingPrivateService;
  private readonly groupService: OnboardingGroupService;
  private readonly groupJoinService: GroupJoinService;
  private readonly groupCommandRegistry = new GroupCommandRegistry();
  private readonly identityResolution: IdentityResolutionService;

  constructor(
    ownerPhoneNumber: string,
    private readonly messenger: OnboardingMessenger,
    private readonly userAccountRepository: OnboardingUserAccountRepository,
    private readonly ownedBotRuntime?: OwnedBotRuntimeService,
    groupAuthorization?: GroupAuthorizationService,
    groupAdministration?: GroupAdministration,
    privateBotSessionStore?: PrivateBotSessionStore,
    ownBotInteractionStore?: OwnBotInteractionStore,
    private readonly aiRuntime?: AiRuntimeService,
    private readonly masterBotAi?: MasterBotAiService,
    private readonly masterBotIdentities: readonly string[] = [],
    private readonly masterGroupInviteClient?: GroupInviteClient,
    groupJoinService?: GroupJoinService,
    groupSettingsStore?: GroupSettingsStore,
  ) {
    if (!userAccountRepository) {
      throw new Error('userAccountRepository is required for WhatsAppOnboardingService.');
    }
    const normalizedNumber = ownerPhoneNumber.replace(/\D/g, '');
    this.ownerIdentities = [{ provider: 'baileys', kind: 'jid', value: `${normalizedNumber}@s.whatsapp.net` }];
    this.identityResolution = new IdentityResolutionService(this.userAccountRepository);
    this.privateService = new OnboardingPrivateService(this.messenger, privateBotSessionStore);
    this.ownBotInteractionStore = ownBotInteractionStore ?? new InMemoryOwnBotInteractionStore();
    this.groupService = new OnboardingGroupService(
      this.messenger,
      groupAuthorization,
      groupAdministration,
      groupAuthorization,
      groupSettingsStore,
    );
    this.groupJoinService = groupJoinService ?? new GroupJoinService();

    this.pipeline = new WhatsAppInboundPipeline<proto.IMessage>({
      getRegisteredOwnerIdentities: async () => this.ownerIdentities,
      getSenderState: async (sender) => {
        const resolved = await this.identityResolution.resolve(sender, this.ownerIdentities);
        return {
          ...(resolved.savedLocale ? { savedLocale: resolved.savedLocale } : {}),
          isAlreadyEnrolled: resolved.isAlreadyEnrolled,
        };
      },
      dispatch: async (interaction, message) => {
        await this.dispatch(interaction, message.sender, message.content, message.providerMessageId);
      },
    });
  }

  async handle(message: InboundWhatsAppMessage, executionContext?: BotExecutionContext): Promise<void> {
    if (message.isGroup) {
      const deduplicationKey = JSON.stringify([
        message.botId,
        message.chatJid,
        message.sender.provider,
        message.sender.kind,
        message.sender.value,
        message.providerMessageId,
      ]);
      if (this.seenGroupMessageIds.has(deduplicationKey) || this.pendingGroupMessageIds.has(deduplicationKey)) return;

      this.pendingGroupMessageIds.add(deduplicationKey);
      try {
        const rawText =
          readText(message.content) ||
          message.content.imageMessage?.caption?.trim() ||
          message.content.videoMessage?.caption?.trim() ||
          message.content.documentMessage?.caption?.trim() ||
          '';
        // Apply group moderation before command/AI processing. Admin exemption is
        // resolved from live WhatsApp metadata inside the group service.
        if (message.chatJid.endsWith('@g.us') && message.participantIdentity) {
          const moderationResult = await this.groupService.enforceInboundModeration({
            botId: message.botId,
            groupJid: message.chatJid,
            senderJid: message.sender.value,
            text: rawText,
            hasSticker: Boolean(message.content.stickerMessage),
            messageKey: {
              remoteJid: message.chatJid,
              id: message.providerMessageId,
              ...(message.participantIdentity?.value ? { participant: message.participantIdentity.value } : {}),
              fromMe: false,
            },
          });
          if (moderationResult.deleted) return;
        }
        const command = this.groupCommandRegistry.resolve(rawText);
        if (command && message.chatJid.endsWith('@g.us') && message.participantIdentity) {
          const context =
            executionContext ??
            createBotExecutionContext({
              botId: message.botId,
              botKind: message.botId === MASTER_BOT_ID ? 'MASTER_BOT' : 'OWN_BOT',
              chatJid: message.chatJid,
              isGroup: true,
              sender: message.sender,
              participantIdentity: message.participantIdentity,
              outboundSender: this.messenger,
            });
          const contextInfo = message.content.extendedTextMessage?.contextInfo;
          const quotedMsg = contextInfo?.quotedMessage;
          const quotedText =
            quotedMsg?.conversation?.trim() ||
            quotedMsg?.extendedTextMessage?.text?.trim() ||
            quotedMsg?.imageMessage?.caption?.trim() ||
            quotedMsg?.videoMessage?.caption?.trim() ||
            quotedMsg?.documentMessage?.caption?.trim() ||
            undefined;
          let media: GroupMentionMedia | undefined;
          if (command.action.type === 'HIDE_TAG') {
            const mediaSource =
              message.content.imageMessage || message.content.videoMessage || message.content.documentMessage
                ? message.content
                : quotedMsg;
            if (mediaSource?.imageMessage) {
              const data = (await downloadMediaMessage(
                { key: { remoteJid: message.chatJid, id: message.providerMessageId }, message: mediaSource },
                'buffer',
                {},
              )) as Buffer;
              media = {
                kind: 'image',
                data,
                mimeType: mediaSource.imageMessage.mimetype || 'image/jpeg',
              };
            } else if (mediaSource?.videoMessage) {
              const data = (await downloadMediaMessage(
                { key: { remoteJid: message.chatJid, id: message.providerMessageId }, message: mediaSource },
                'buffer',
                {},
              )) as Buffer;
              media = {
                kind: 'video',
                data,
                mimeType: mediaSource.videoMessage.mimetype || 'video/mp4',
              };
            } else if (mediaSource?.documentMessage) {
              const data = (await downloadMediaMessage(
                { key: { remoteJid: message.chatJid, id: message.providerMessageId }, message: mediaSource },
                'buffer',
                {},
              )) as Buffer;
              media = {
                kind: 'document',
                data,
                mimeType: mediaSource.documentMessage.mimetype || 'application/octet-stream',
                ...(mediaSource.documentMessage.fileName ? { fileName: mediaSource.documentMessage.fileName } : {}),
              };
            }
          }
          try {
            const reply = await this.groupService.handleCommand(context, command, {
              ...(contextInfo?.mentionedJid ? { mentionedJids: contextInfo.mentionedJid } : {}),
              ...(contextInfo?.participant ? { quotedParticipantJid: contextInfo.participant } : {}),
              ...(contextInfo?.stanzaId
                ? {
                    quotedMessageKey: {
                      remoteJid: contextInfo.remoteJid ?? message.chatJid,
                      id: contextInfo.stanzaId,
                      ...(contextInfo.participant ? { participant: contextInfo.participant } : {}),
                    },
                  }
                : {}),
              ...(quotedText ? { quotedText } : {}),
              ...(media ? { media } : {}),
            });
            if (reply && command.action.type !== 'SET_MESSAGING_MODE') {
              await this.messenger.sendText(message.chatJid, reply);
            }
          } catch (error) {
            if (error instanceof GroupAuthorizationError) {
              return;
            }
            throw error;
          }
          return;
        }

        if (message.botId === MASTER_BOT_ID && this.masterBotAi) {
          const mention = detectMasterBotGroupMention(
            message.content,
            rawText,
            this.masterBotIdentities,
            message.resolvedMentionedJids,
          );
          const mentionJids = [
            ...(message.content.extendedTextMessage?.contextInfo?.mentionedJid ?? []),
            ...(message.content.imageMessage?.contextInfo?.mentionedJid ?? []),
            ...(message.content.videoMessage?.contextInfo?.mentionedJid ?? []),
            ...(message.content.audioMessage?.contextInfo?.mentionedJid ?? []),
            ...(message.content.documentMessage?.contextInfo?.mentionedJid ?? []),
          ];
          const identityKind = (jid: string): 'lid' | 'pn' | 'other' => {
            if (jid.endsWith('@lid')) return 'lid';
            if (jid.endsWith('@s.whatsapp.net')) return 'pn';
            return 'other';
          };
          this.logger.log(
            `Master Bot group AI diagnostic: ${JSON.stringify({
              stage: 'mention_detection',
              mentioned: mention.mentioned,
              configuredIdentityCount: this.masterBotIdentities.length,
              senderKind: message.sender.kind,
              mentionCount: mentionJids.length,
              mentionKinds: [...new Set(mentionJids.map(identityKind))],
              resolvedMentionCount: message.resolvedMentionedJids?.length ?? 0,
            })}`,
          );
          if (!mention.mentioned) {
            this.logger.log(
              `Master Bot group AI diagnostic: ${JSON.stringify({
                stage: 'mention_detection',
                outcome: 'skipped',
                reason: 'master_bot_mention_not_matched',
              })}`,
            );
          }
          if (mention.mentioned) {
            const account = await this.userAccountRepository.findByIdentity(message.sender);
            this.logger.log(
              `Master Bot group AI diagnostic: ${JSON.stringify({
                stage: 'sender_account_lookup',
                found: Boolean(account),
                senderKind: message.sender.kind,
              })}`,
            );
            if (!account) {
              this.logger.warn(
                `Master Bot group AI diagnostic: ${JSON.stringify({
                  stage: 'sender_account_lookup',
                  outcome: 'skipped',
                  reason: 'sender_account_not_found',
                })}`,
              );
              return;
            }
            this.logger.log(
              `Master Bot group AI diagnostic: ${JSON.stringify({
                stage: 'ai_invocation',
                outcome: 'started',
              })}`,
            );
            const reply = await this.masterBotAi.handleMention({
              botId: message.botId,
              accountId: account.id,
              actorRole: account.role,
              chatId: message.chatJid,
              chatType: 'group',
              messageId: message.providerMessageId,
              senderId: message.sender.value,
              receivedAt: message.receivedAt,
              text: mention.cleanedText,
              mentionMetadata: {
                mentionedByJid: mention.mentionedByJid,
              },
              ...(message.downloadImage ? { downloadImage: message.downloadImage } : {}),
              ...(message.content.imageMessage?.mimetype
                ? { imageMimeType: message.content.imageMessage.mimetype }
                : {}),
              ...(message.downloadVideo ? { downloadVideo: message.downloadVideo } : {}),
              ...(message.content.videoMessage?.mimetype
                ? { videoMimeType: message.content.videoMessage.mimetype }
                : {}),
              ...(message.downloadAudio ? { downloadAudio: message.downloadAudio } : {}),
              ...(message.audioMimeType ? { audioMimeType: message.audioMimeType } : {}),
              ...(message.downloadDocument ? { downloadDocument: message.downloadDocument } : {}),
              ...(message.documentMimeType ? { documentMimeType: message.documentMimeType } : {}),
              ...(message.documentFileName ? { documentFileName: message.documentFileName } : {}),
            });
            this.logger.log(
              `Master Bot group AI diagnostic: ${JSON.stringify({
                stage: 'ai_invocation',
                outcome: 'completed',
              })}`,
            );
            await this.messenger.sendText(message.chatJid, reply);
          }
        } else if (message.botId === MASTER_BOT_ID) {
          this.logger.warn(
            `Master Bot group AI diagnostic: ${JSON.stringify({
              stage: 'ai_invocation',
              outcome: 'skipped',
              reason: 'master_bot_ai_service_unavailable',
            })}`,
          );
        }
      } finally {
        this.pendingGroupMessageIds.delete(deduplicationKey);
        this.rememberGroupMessageId(deduplicationKey);
      }
      return;
    }

    const mediaDownloaderKey = this.getMediaDownloaderKey(message.sender, message.providerMessageId);
    if (message.downloadImage) this.mediaDownloaders.set(mediaDownloaderKey, message.downloadImage);
    try {
      await this.pipeline.handle({
        providerMessageId: message.providerMessageId,
        sender: message.sender,
        chatJid: message.chatJid,
        isGroup: message.isGroup,
        content: message.content,
        receivedAt: message.receivedAt,
      });
    } finally {
      this.mediaDownloaders.delete(mediaDownloaderKey);
    }
  }

  private getMediaDownloaderKey(sender: ProviderIdentity, providerMessageId: string): string {
    return JSON.stringify([sender.provider, sender.kind, sender.value, providerMessageId]);
  }

  private rememberGroupMessageId(key: string): void {
    this.seenGroupMessageIds.add(key);
    if (this.seenGroupMessageIds.size > 10_000) {
      const oldest = this.seenGroupMessageIds.values().next().value;
      if (oldest !== undefined) this.seenGroupMessageIds.delete(oldest);
    }
  }

  private async dispatch(
    interaction: InitialInteraction,
    sender: ProviderIdentity,
    content: proto.IMessage,
    providerMessageId?: string,
  ): Promise<void> {
    const input = readText(content);
    const locale = 'locale' in interaction ? interaction.locale : undefined;
    if (input.toLowerCase().startsWith('.gc')) {
      await this.messenger.sendText(
        sender.value,
        locale === 'id' ? 'Perintah ini hanya dapat digunakan di grup.' : 'This command can only be used in a group.',
      );
      return;
    }
    const account = await this.userAccountRepository.findByIdentity(sender);
    if (
      account &&
      (await this.privateService.handleInput(
        sender.value,
        account.id,
        content,
        input,
        providerMessageId
          ? this.mediaDownloaders.get(this.getMediaDownloaderKey(sender, providerMessageId))
          : undefined,
        locale,
      ))
    )
      return;
    if (!hasSupportedTextInteraction(content)) {
      const messageType = describeInboundMessageType(content);
      const locale = 'locale' in interaction ? interaction.locale : undefined;
      await this.messenger.sendText(sender.value, unsupportedMessage(messageType, locale));
      return;
    }

    if (interaction.next === 'SELECT_LOCALE') {
      const locale = parseLocale(input);
      if (!locale) {
        await this.messenger.sendList(sender.value, 'Pilih bahasa / Choose your language', {
          buttonText: 'Pilih Bahasa / Choose Language',
          sections: [
            {
              title: 'LANGUAGE / BAHASA',
              rows: [
                { id: 'locale:id', title: 'Bahasa Indonesia', description: 'Gunakan Bahasa Indonesia' },
                { id: 'locale:en', title: 'English', description: 'Use English' },
              ],
            },
          ],
        });
        return;
      }

      const existing = await this.userAccountRepository.findByIdentity(sender);
      if (existing) {
        await this.userAccountRepository.updateLocale(existing.id, locale);
      } else {
        await this.userAccountRepository.createWithIdentity({
          id: randomUUID(),
          identityId: randomUUID(),
          identity: sender,
          role: interaction.role,
          locale,
        });
      }
      const next = resolveInitialInteraction(sender, this.ownerIdentities, locale, Boolean(existing?.enrolledAt));
      await this.dispatch(next, sender, content);
      return;
    }

    if (interaction.next === 'USER_FIRST_CONTACT') {
      const existing = await this.userAccountRepository.findByIdentity(sender);
      if (existing) await this.userAccountRepository.markEnrolled(existing.id);
      await this.sendUserChoices(sender.value, interaction.locale);
      return;
    }

    const pendingInteraction = account
      ? await this.ownBotInteractionStore.findPending(this.messenger.botId, account.id)
      : undefined;
    const isMenuAction =
      input.startsWith('own-bot:') ||
      input.startsWith('option:') ||
      input.startsWith('locale:') ||
      input.startsWith('ai:');
    if (pendingInteraction?.action === 'PAIRING_CODE' && isMenuAction && account) {
      await this.ownBotInteractionStore.deletePending(this.messenger.botId, account.id);
    } else if (pendingInteraction?.action === 'PAIRING_CODE' && this.ownedBotRuntime && account) {
      if (!/^\+[1-9]\d{7,14}$/.test(input.trim())) {
        await this.messenger.sendText(
          sender.value,
          account.locale === 'id'
            ? 'Nomor harus menggunakan format E.164, misalnya +628123456789. Silakan coba lagi.'
            : 'The number must use E.164 format, for example +628123456789. Please try again.',
        );
        return;
      }
      await this.ownBotInteractionStore.deletePending(this.messenger.botId, account.id);
      try {
        this.pairingRecipients.set(account.id, sender.value);
        const result = await this.ownedBotRuntime.requestDualPairing({
          userAccountId: account.id,
          method: 'PAIRING_CODE',
          phoneNumber: input.trim(),
        });
        void result;
      } catch (error) {
        this.pairingRecipients.delete(account.id);
        await this.messenger.sendText(
          sender.value,
          `OWN BOT pairing failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        );
        throw error;
      }
      return;
    }

    if (input.startsWith('ai:')) {
      const prompt = input.slice('ai:'.length).trim();
      if (!account || !this.aiRuntime || !interaction.role) {
        await this.messenger.sendText(sender.value, 'AI workflow is unavailable for this account.');
        return;
      }
      if (!/\b(own\s*bot|own-bot|status|cek status|statusnya)\b/i.test(prompt)) {
        await this.messenger.sendText(
          sender.value,
          account.locale === 'id'
            ? 'Workflow AI saat ini hanya mendukung pemeriksaan status OWN BOT. Gunakan menu untuk tindakan lainnya.'
            : 'The AI workflow currently supports OWN BOT status checks only. Use the menus for other actions.',
        );
        return;
      }
      try {
        // The account comes from persistent lookup by the verified provider identity;
        // the role comes from the inbound pipeline's configured OWNER-identity resolution.
        // Never derive either value from the message text or AI-provider output.
        const response = await this.aiRuntime.runWorkflow(prompt, account.id, interaction.role, randomUUID());
        await this.messenger.sendText(sender.value, response);
      } catch (error) {
        await this.messenger.sendText(
          sender.value,
          account.locale === 'id'
            ? 'Workflow AI belum tersedia atau gagal diproses. Silakan coba lagi nanti.'
            : 'The AI workflow is unavailable or could not be completed. Please try again later.',
        );
        throw error;
      }
      return;
    }

    const pendingJoin = account ? this.pendingJoinRequests.get(account.id) : undefined;
    const isMenuOrCommand =
      input.startsWith('own-bot:') ||
      input.startsWith('bot-group:') ||
      input.startsWith('group:') ||
      input.startsWith('option:') ||
      input.startsWith('locale:') ||
      input.startsWith('ai:');
    if (pendingJoin && isMenuOrCommand && account) {
      this.pendingJoinRequests.delete(account.id);
    } else if (pendingJoin && account) {
      this.pendingJoinRequests.delete(account.id);
      let client: GroupInviteClient | undefined;
      let targetSessionId = MASTER_BOT_ID;
      if (pendingJoin.botIdentity === 'master-bot') {
        client = this.masterGroupInviteClient;
      } else if (pendingJoin.ownBotId && this.ownedBotRuntime) {
        const ownBotId = pendingJoin.ownBotId;
        targetSessionId = ownBotId;
        const ownedRuntime = this.ownedBotRuntime;
        client = {
          botId: ownBotId,
          isConnected: () => ownedRuntime.isOwnedBotConnected(account.id, ownBotId),
          getGroupInviteInfo: (code) => ownedRuntime.getGroupInviteInfoForOwnedBot(account.id, ownBotId, code),
          acceptGroupInvite: (code) => ownedRuntime.acceptGroupInviteForOwnedBot(account.id, ownBotId, code),
        };
      }
      if (!client) {
        await this.messenger.sendText(sender.value, 'Session bot tidak tersedia.');
        return;
      }
      const result = await this.groupJoinService.joinGroup({
        userId: account.id,
        botIdentity: pendingJoin.botIdentity,
        ...(pendingJoin.ownBotId ? { ownBotId: pendingJoin.ownBotId } : {}),
        targetSessionId,
        chatId: sender.value,
        messageId: providerMessageId ?? randomUUID(),
        rawInviteLink: input,
        receivedAt: new Date(),
        client,
      });
      await this.messenger.sendText(sender.value, result.message);
      return;
    }

    if (input === 'bot-group:join') {
      if (!account) {
        await this.messenger.sendText(sender.value, 'User account not found.');
        return;
      }
      this.pendingJoinRequests.set(account.id, { botIdentity: 'master-bot' });
      await this.messenger.sendText(
        sender.value,
        locale === 'id'
          ? 'Kirimkan invite link grup WhatsApp (contoh: https://chat.whatsapp.com/...).'
          : 'Send the WhatsApp group invite link (e.g. https://chat.whatsapp.com/...).',
      );
      return;
    }

    if (input.startsWith('own-bot:') && this.ownedBotRuntime) {
      await this.handleOwnBotAction(sender, input);
      return;
    }

    if (input.startsWith('image-tool:')) {
      const account = await this.userAccountRepository.findByIdentity(sender);
      if (account && (await this.privateService.startTool(sender.value, account.id, input, interaction.locale))) return;
    }
    if (input === 'image-tools:cancel') {
      await this.sendMainMenu(sender.value, interaction.locale, false);
      return;
    }
    if (input === 'group:messaging-mode') {
      await this.messenger.sendText(
        sender.value,
        interaction.locale === 'id'
          ? [
              'Pengaturan pesan dilakukan di dalam grup. Admin grup dapat mengirim',
              '.gc close untuk membatasi pesan hanya bagi admin, atau .gc open',
              'untuk mengizinkan semua anggota. Sanz Botz ⚡ juga harus menjadi admin grup.',
            ].join(' ')
          : [
              'Messaging settings are controlled inside the group. A group admin can',
              'send .gc close to restrict messages to admins, or .gc open to allow',
              'all members. Sanz Botz ⚡ must also be a group admin.',
            ].join(' '),
      );
      return;
    }
    if (input === 'group:back') {
      await this.sendMainMenu(sender.value, interaction.locale, interaction.next === 'OWNER_FLOW');
      return;
    }
    const selectedOption = parseOption(input);
    if (selectedOption) {
      if (selectedOption === 'CHAT_OWNER') {
        const ownerNumber = this.ownerIdentities[0]?.value.split('@')[0];
        if (!ownerNumber) {
          await this.messenger.sendText(
            sender.value,
            interaction.locale === 'id' ? 'Kontak Owner belum tersedia.' : 'The Owner contact is unavailable.',
          );
          return;
        }
        const ownerChatUrl = `https://wa.me/${ownerNumber}`;
        await this.messenger.sendText(
          sender.value,
          interaction.locale === 'id'
            ? `Klik tautan berikut untuk langsung chat dengan Owner 👑:\n${ownerChatUrl}`
            : `Tap the link below to chat directly with the Owner 👑:\n${ownerChatUrl}`,
        );
        return;
      }
      if (selectedOption === 'BOT_PRIVATE') {
        await this.privateService.showMenu(sender.value, interaction.locale);
        return;
      }
      if (selectedOption === 'OWN_BOT' && this.ownedBotRuntime) {
        const account = await this.userAccountRepository.findByIdentity(sender);
        const ownBot = account ? await this.ownedBotRuntime.findByUserAccountId(account.id) : undefined;
        const ownBotStatus =
          account && ownBot?.status === 'CONNECTED'
            ? await this.ownedBotRuntime.getBotStatus(account.id, ownBot.id)
            : undefined;
        const canRecover =
          ownBotStatus?.sessionStatus === 'RECOVERY_REQUIRED' || ownBotStatus?.sessionStatus === 'NOT_RUNNING';
        const rows = !ownBot
          ? [
              {
                id: 'own-bot:qr',
                title: interaction.locale === 'id' ? 'QR Code' : 'QR Code',
                description: interaction.locale === 'id' ? 'Hubungkan nomor WhatsApp' : 'Link a WhatsApp number',
              },
              {
                id: 'own-bot:pairing-code',
                title: 'Pairing Code',
                description: interaction.locale === 'id' ? 'Hubungkan dengan kode' : 'Link with a pairing code',
              },
            ]
          : ownBot.status === 'PAIRING'
            ? [
                {
                  id: 'own-bot:status',
                  title: interaction.locale === 'id' ? 'Status' : 'Status',
                  description: interaction.locale === 'id' ? 'Lihat status pairing' : 'View pairing status',
                },
                {
                  id: 'own-bot:cancel',
                  title: interaction.locale === 'id' ? 'Batalkan Pairing' : 'Cancel Pairing',
                  description:
                    interaction.locale === 'id'
                      ? 'Hapus proses pairing yang belum selesai'
                      : 'Delete the incomplete pairing attempt',
                },
              ]
            : [
                {
                  id: 'own-bot:status',
                  title: interaction.locale === 'id' ? 'Status' : 'Status',
                  description: interaction.locale === 'id' ? 'Lihat status OWN BOT' : 'View OWN BOT status',
                },
                ...(ownBot.status === 'CONNECTED'
                  ? [
                      {
                        id: 'own-bot:join-group',
                        title: 'JOIN GRUP',
                        description:
                          interaction.locale === 'id'
                            ? 'Gabungkan OWN BOT ke grup via invite link'
                            : 'Join a group with your OWN BOT via invite link',
                      },
                    ]
                  : []),
                ...(canRecover
                  ? [
                      {
                        id: 'own-bot:recovery',
                        title: interaction.locale === 'id' ? 'Pulihkan Koneksi' : 'Recover Connection',
                        description:
                          interaction.locale === 'id' ? 'Pulihkan sesi yang sama' : 'Restore the existing session',
                      },
                    ]
                  : []),
                {
                  id: 'own-bot:revoke',
                  title: interaction.locale === 'id' ? 'Cabut OWN BOT' : 'Revoke OWN BOT',
                  description:
                    interaction.locale === 'id'
                      ? 'Hapus seluruh data bot secara permanen'
                      : 'Permanently delete all bot data',
                },
              ];
        await this.messenger.sendList(
          sender.value,
          interaction.locale === 'id' ? 'OWN BOT — pilih tindakan:' : 'OWN BOT — choose an action:',
          {
            buttonText: interaction.locale === 'id' ? 'Pilih Tindakan' : 'Choose Action',
            sections: [{ title: 'OWN BOT', rows }],
          },
        );
        return;
      }
      await this.groupService.showMenu(sender.value, interaction.locale);
      return;
    }

    if (interaction.next === 'OWNER_FLOW') {
      await this.sendMainMenu(sender.value, interaction.locale, true);
      return;
    }

    await this.sendUserChoices(sender.value, interaction.locale);
  }

  private async sendMainMenu(to: string, locale: SupportedLocale, isOwner = false): Promise<void> {
    const text = isOwner
      ? locale === 'id'
        ? `Sanz Botz ⚡ — OWNER

Selamat datang kembali. Pilih menu untuk melanjutkan.`
        : `Sanz Botz ⚡ — OWNER

Welcome back. Choose a menu to continue.`
      : locale === 'id'
        ? 'Hi, mau di mulai dimana ?'
        : 'Hi, where would you like to start?';

    await this.messenger.sendList(to, text, {
      buttonText: locale === 'id' ? 'Pilih Menu' : 'Choose Menu',
      sections: [
        {
          title: locale === 'id' ? 'MENU UTAMA' : 'MAIN MENU',
          rows: [
            {
              id: 'option:BOT_PRIVATE',
              title: 'BOT PRIVATE',
              description: locale === 'id' ? 'Asisten dan fitur pribadi' : 'Private features and tools',
            },
            {
              id: 'option:BOT_GRUP',
              title: '🌐 BOT GRUP',
              description: locale === 'id' ? 'Fitur untuk grup WhatsApp' : 'WhatsApp group features',
            },
            {
              id: 'option:OWN_BOT',
              title: 'OWN BOT',
              description: locale === 'id' ? 'Hubungkan nomor WhatsApp milikmu' : 'Connect your own WhatsApp number',
            },
            {
              id: 'option:CHAT_OWNER',
              title: 'CHAT OWNER 👑',
              description: locale === 'id' ? 'Hubungi Owner secara langsung' : 'Contact the Owner directly',
            },
          ],
        },
      ],
    });
  }

  private async sendUserChoices(to: string, locale: SupportedLocale): Promise<void> {
    await this.sendMainMenu(to, locale);
  }

  private async handleOwnBotAction(sender: ProviderIdentity, action: string): Promise<void> {
    if (!this.ownedBotRuntime) return;
    if (action === 'own-bot:qr') {
      const account = await this.userAccountRepository.findByIdentity(sender);
      if (!account) {
        await this.messenger.sendText(sender.value, 'User account not found.');
        return;
      }
      try {
        this.pairingRecipients.set(account.id, sender.value);
        const result = await this.ownedBotRuntime.requestDualPairing({ userAccountId: account.id, method: 'QR_CODE' });
        void result;
      } catch (error) {
        this.pairingRecipients.delete(account.id);
        await this.messenger.sendText(
          sender.value,
          `OWN BOT pairing failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        );
        throw error;
      }
      return;
    }
    if (action === 'own-bot:pairing-code') {
      const account = await this.userAccountRepository.findByIdentity(sender);
      if (!account) {
        await this.messenger.sendText(sender.value, 'User account not found.');
        return;
      }
      await this.ownBotInteractionStore.upsertPending({
        botId: this.messenger.botId,
        userAccountId: account.id,
        action: 'PAIRING_CODE',
      });
      await this.messenger.sendText(sender.value, 'Send your WhatsApp number in E.164 format (e.g. +628123456789).');
      return;
    }
    const account = await this.userAccountRepository.findByIdentity(sender);
    if (!account) {
      await this.messenger.sendText(sender.value, 'User account not found.');
      return;
    }
    if (action === 'own-bot:revoke:cancel') {
      const pending = await this.ownBotInteractionStore.findPending(this.messenger.botId, account.id);
      if (pending?.action !== 'REVOKE_CONFIRM') {
        await this.messenger.sendText(sender.value, 'No pending OWN BOT revocation confirmation.');
        return;
      }
      await this.ownBotInteractionStore.deletePending(this.messenger.botId, account.id);
      await this.messenger.sendText(sender.value, 'OWN BOT revocation cancelled.');
      return;
    }
    if (action === 'own-bot:revoke:confirm') {
      const pending = await this.ownBotInteractionStore.findPending(this.messenger.botId, account.id);
      if (pending?.action !== 'REVOKE_CONFIRM' || !pending.targetBotId) {
        await this.messenger.sendText(sender.value, 'No pending OWN BOT revocation confirmation.');
        return;
      }
      try {
        await this.ownedBotRuntime.revokeBot(account.id, pending.targetBotId);
        await this.ownBotInteractionStore.deletePending(this.messenger.botId, account.id);
        this.pairingRecipients.delete(account.id);
        await this.messenger.sendText(
          sender.value,
          account.locale === 'id'
            ? 'OWN BOT telah dicabut permanen dan seluruh data bot telah dihapus.'
            : 'OWN BOT has been permanently revoked and its bot data deleted.',
        );
      } catch (error) {
        await this.messenger.sendText(
          sender.value,
          `OWN BOT revocation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        );
        throw error;
      }
      return;
    }
    const ownBot = await this.ownedBotRuntime.findByUserAccountId(account.id);
    if (!ownBot) {
      await this.messenger.sendText(sender.value, 'No OWN BOT found for your account.');
      return;
    }
    if (action === 'own-bot:join-group') {
      if (!this.ownedBotRuntime) {
        await this.messenger.sendText(sender.value, 'OWN BOT runtime is unavailable.');
        return;
      }
      const existing = await this.ownedBotRuntime.findByUserAccountId(account.id);
      if (
        !existing ||
        existing.status !== 'CONNECTED' ||
        !this.ownedBotRuntime.isOwnedBotConnected(account.id, existing.id)
      ) {
        await this.messenger.sendText(sender.value, 'Session bot terputus');
        return;
      }
      this.pendingJoinRequests.set(account.id, { botIdentity: 'own-bot', ownBotId: existing.id });
      await this.messenger.sendText(
        sender.value,
        account.locale === 'id'
          ? 'Kirimkan invite link grup WhatsApp untuk OWN BOT Anda (contoh: https://chat.whatsapp.com/...).'
          : 'Send the WhatsApp group invite link for your OWN BOT (e.g. https://chat.whatsapp.com/...).',
      );
      return;
    }

    if (action === 'own-bot:status') {
      const status = await this.ownedBotRuntime.getBotStatus(account.id, ownBot.id);
      await this.messenger.sendText(
        sender.value,
        `OWN BOT status: record=${status.recordStatus}, session=${status.sessionStatus}${
          status.pairingStatus ? `, pairing=${status.pairingStatus}` : ''
        }.`,
      );
      return;
    }
    if (action === 'own-bot:cancel') {
      await this.ownedBotRuntime.cancelPairing(account.id, ownBot.id);
      await this.ownBotInteractionStore.deletePending(this.messenger.botId, account.id);
      this.pairingRecipients.delete(account.id);
      await this.messenger.sendText(sender.value, 'OWN BOT pairing cancelled.');
      return;
    }
    if (action === 'own-bot:revoke') {
      await this.ownBotInteractionStore.upsertPending({
        botId: this.messenger.botId,
        userAccountId: account.id,
        action: 'REVOKE_CONFIRM',
        targetBotId: ownBot.id,
      });
      await this.messenger.sendList(
        sender.value,
        account.locale === 'id'
          ? 'Pencabutan bersifat permanen. Identitas OWN BOT, koneksi, autentikasi terenkripsi, konfigurasi grup, ' +
              'dan seluruh data milik bot akan dihapus. Akun USER tetap ada.'
          : 'REVOKED is permanent. This deletes the OWN BOT identity, connection, encrypted authentication state, ' +
              'group configuration, and all bot-scoped data. The USER account remains.',
        {
          buttonText: account.locale === 'id' ? 'Konfirmasi Pencabutan' : 'Confirm Revocation',
          sections: [
            {
              title: account.locale === 'id' ? 'Penghapusan permanen' : 'Permanent deletion',
              rows: [
                {
                  id: 'own-bot:revoke:confirm',
                  title: account.locale === 'id' ? 'Cabut permanen' : 'Revoke permanently',
                  description: account.locale === 'id' ? 'Hapus seluruh data OWN BOT' : 'Delete all OWN BOT data',
                },
                {
                  id: 'own-bot:revoke:cancel',
                  title: account.locale === 'id' ? 'Batal' : 'Cancel',
                  description: account.locale === 'id' ? 'Pertahankan sesi OWN BOT' : 'Keep the OWN BOT session',
                },
              ],
            },
          ],
        },
      );
      return;
    }
    if (action === 'own-bot:recovery') {
      try {
        await this.ownedBotRuntime.recoverBot(account.id, ownBot.id);
        await this.messenger.sendText(sender.value, 'OWN BOT recovery started.');
      } catch (error) {
        await this.messenger.sendText(
          sender.value,
          `OWN BOT recovery failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        );
        throw error;
      }
    }
  }

  /** Delivers ephemeral pairing material only to the chat that initiated the pairing. */
  async deliverPairingQr(userAccountId: string, botId: string, qr: string): Promise<void> {
    const recipient = this.pairingRecipients.get(userAccountId);
    if (!recipient) return;
    const image = await QRCode.toBuffer(qr, { type: 'png', errorCorrectionLevel: 'M', margin: 2, width: 640 });
    await this.messenger.sendImage(recipient, image, 'image/png', `Scan QR untuk OWN BOT (${botId})`);
  }

  async deliverPairingCode(userAccountId: string, botId: string, code: string): Promise<void> {
    const recipient = this.pairingRecipients.get(userAccountId);
    if (!recipient) return;
    const text = `Pairing code OWN BOT (${botId}): ${code}`;
    if (this.messenger.sendCopyCode) {
      await this.messenger.sendCopyCode(recipient, text, 'Copy Code', code);
      return;
    }
    await this.messenger.sendText(recipient, text);
  }
}
