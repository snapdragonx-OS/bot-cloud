import { randomUUID } from 'node:crypto';
import QRCode from 'qrcode';
import type { proto } from '@whiskeysockets/baileys';
import type { BotCloudRole, BotOutboundSender, ProviderIdentity, SupportedLocale } from '@bot-cloud/contracts';
import type { UserAccountRecord } from '@bot-cloud/database';
import {
  createBotExecutionContext,
  IdentityResolutionService,
  LOCAL_IMAGE_TOOLS_MENU,
  DEFAULT_IMAGE_MAX_FILE_BYTES,
  ImageToolProcessor,
  ImageToolsSession,
  WhatsAppInboundPipeline,
  resolveInitialInteraction,
  type ImageToolId,
  type GroupAdministrationService,
  type InitialInteraction,
  type UserIdentityRepository,
} from '@bot-cloud/server-core';

import type { OwnedBotRuntimeService } from './owned-bot-runtime.service.js';
import type { InboundWhatsAppMessage } from './baileys.transport.js';

export type OnboardingMessenger = BotOutboundSender;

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
  if (value === 'locale:id' || value === 'id' || value === '1' || value === 'bahasa indonesia') {
    return 'id';
  }
  if (value === 'locale:en' || value === 'en' || value === '2' || value === 'english') {
    return 'en';
  }
  return undefined;
}

function parseOption(input: string): string | undefined {
  const value = input.trim().toUpperCase();
  const match = value.match(/^(?:OPTION:)?(BOT_PRIVATE|BOT_GRUP|OWN_BOT)$/);
  if (match) return match[1];
  return ['BOT_PRIVATE', 'BOT_GRUP', 'OWN_BOT'].includes(value) ? value : undefined;
}

function parseImageTool(input: string): ImageToolId | undefined {
  const value = input.trim().toLowerCase();
  if (!value.startsWith('image-tool:')) return undefined;
  const selected = value.slice('image-tool:'.length);
  return LOCAL_IMAGE_TOOLS_MENU.some((tool) => tool.id === selected) ? (selected as ImageToolId) : undefined;
}

function isCancel(input: string): boolean {
  return ['cancel', 'batal', 'image-tools:cancel'].includes(input.trim().toLowerCase());
}

function isDone(input: string): boolean {
  return ['done', 'selesai', 'image-tools:done'].includes(input.trim().toLowerCase());
}

function parseGroupAdministrationCommand(input: string): 'OPEN' | 'CLOSED' | undefined {
  const value = input.trim().toLowerCase();
  if (value === '.gc open') return 'OPEN';
  if (value === '.gc close') return 'CLOSED';
  return undefined;
}

/**
 * Live onboarding orchestration backed by persistent PostgreSQL user_accounts / user_identities.
 */
export class WhatsAppOnboardingService {
  private readonly ownerIdentities: readonly ProviderIdentity[];
  private readonly pipeline: WhatsAppInboundPipeline<proto.IMessage>;
  private readonly imageToolSessions = new Map<string, ImageToolsSession>();
  private readonly imageToolProcessor = new ImageToolProcessor();
  private readonly mediaDownloaders = new Map<string, () => Promise<Buffer>>();
  private readonly pendingOwnBotMethod = new Map<string, 'QR_CODE' | 'PAIRING_CODE'>();
  private readonly pairingRecipients = new Map<string, string>();
  private readonly identityResolution: IdentityResolutionService;

  constructor(
    ownerPhoneNumber: string,
    private readonly messenger: OnboardingMessenger,
    private readonly userAccountRepository: OnboardingUserAccountRepository,
    private readonly ownedBotRuntime?: OwnedBotRuntimeService,
    private readonly groupAdministration?: GroupAdministrationService,
  ) {
    if (!userAccountRepository) {
      throw new Error('userAccountRepository is required for WhatsAppOnboardingService.');
    }
    const normalizedNumber = ownerPhoneNumber.replace(/\D/g, '');
    this.ownerIdentities = [{ provider: 'baileys', kind: 'jid', value: `${normalizedNumber}@s.whatsapp.net` }];
    this.identityResolution = new IdentityResolutionService(this.userAccountRepository);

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
        await this.dispatch(
          interaction,
          message.sender,
          message.content,
          message.providerMessageId,
          message.chatJid,
          message.isGroup,
        );
      },
    });
  }

  async handle(message: InboundWhatsAppMessage): Promise<void> {
    // Drop ordinary group chatter before creating execution context or entering
    // the inbound pipeline, which performs persistent identity lookups.
    if (message.isGroup && !readText(message.content).startsWith('.')) return;

    createBotExecutionContext({
      botId: message.botId,
      botKind: message.botId === 'master-bot' ? 'MASTER_BOT' : 'OWN_BOT',
      chatJid: message.chatJid,
      isGroup: message.isGroup,
      sender: message.sender,
      ...(message.participantIdentity ? { participantIdentity: message.participantIdentity } : {}),
      outboundSender: this.messenger,
    });
    if (message.downloadImage) this.mediaDownloaders.set(message.providerMessageId, message.downloadImage);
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
      this.mediaDownloaders.delete(message.providerMessageId);
    }
  }

  private async dispatch(
    interaction: InitialInteraction,
    sender: ProviderIdentity,
    content: proto.IMessage,
    providerMessageId?: string,
    chatJid?: string,
    isGroup?: boolean,
  ): Promise<void> {
    const input = readText(content);
    const groupMode = parseGroupAdministrationCommand(input);
    if (isGroup) {
      if (groupMode) {
        const locale = 'locale' in interaction ? interaction.locale : undefined;
        await this.handleGroupAdministrationCommand(sender, groupMode, chatJid, true, locale);
      }
      return;
    }
    const activeImageSession = this.imageToolSessions.get(sender.value);

    if (activeImageSession) {
      await this.dispatchImageTool(sender.value, content, input, activeImageSession, providerMessageId);
      return;
    }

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
      await this.dispatch(next, sender, content, undefined, chatJid, isGroup);
      return;
    }

    if (interaction.next === 'USER_FIRST_CONTACT') {
      const existing = await this.userAccountRepository.findByIdentity(sender);
      if (existing) await this.userAccountRepository.markEnrolled(existing.id);
      await this.sendUserChoices(sender.value, interaction.locale);
      return;
    }

    const pendingMethod = this.pendingOwnBotMethod.get(sender.value);
    if (pendingMethod && this.ownedBotRuntime) {
      this.pendingOwnBotMethod.delete(sender.value);
      const account = await this.userAccountRepository.findByIdentity(sender);
      if (!account) {
        await this.messenger.sendText(sender.value, 'User account not found.');
        return;
      }
      try {
        this.pairingRecipients.set(account.id, sender.value);
        if (pendingMethod === 'PAIRING_CODE' && !/^\+[1-9]\d{7,14}$/.test(input.trim())) {
          throw new Error('Phone number must use E.164 format.');
        }
        const result = await this.ownedBotRuntime.requestDualPairing({
          userAccountId: account.id,
          method: pendingMethod,
          ...(pendingMethod === 'PAIRING_CODE' ? { phoneNumber: input.trim() } : {}),
        });
        await this.messenger.sendText(sender.value, `OWN BOT pairing (${pendingMethod}) started for ${result.botId}.`);
      } catch (error) {
        await this.messenger.sendText(
          sender.value,
          `OWN BOT pairing failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        );
      }
      return;
    }

    if (input.startsWith('own-bot:') && this.ownedBotRuntime) {
      await this.handleOwnBotAction(sender, input);
      return;
    }

    if (input.startsWith('image-tool:') || input === 'image-tools:cancel' || input === 'image-tools:done') {
      const selectedImageTool = parseImageTool(input);
      if (selectedImageTool) {
        const session = new ImageToolsSession();
        session.selectTool(selectedImageTool);
        this.imageToolSessions.set(sender.value, session);
        await this.promptForImageToolInput(sender.value, session, interaction.locale);
      } else if (input === 'image-tools:cancel') {
        await this.sendMainMenu(sender.value, interaction.locale, false);
      }
      return;
    }

    const selectedOption = parseOption(input);
    if (selectedOption) {
      if (selectedOption === 'BOT_PRIVATE') {
        await this.sendImageToolsMenu(sender.value, interaction.locale);
        return;
      }
      if (selectedOption === 'OWN_BOT' && this.ownedBotRuntime) {
        await this.messenger.sendList(sender.value, 'OWN BOT — pilih tindakan:', {
          buttonText: interaction.locale === 'id' ? 'Pilih Tindakan' : 'Choose Action',
          sections: [
            {
              title: 'OWN BOT',
              rows: [
                { id: 'own-bot:status', title: 'Status', description: 'Lihat status OWN BOT' },
                { id: 'own-bot:qr', title: 'QR Code', description: 'Hubungkan nomor WhatsApp' },
                { id: 'own-bot:pairing-code', title: 'Pairing Code', description: 'Hubungkan dengan kode' },
                { id: 'own-bot:cancel', title: 'Cancel Pairing', description: 'Batalkan proses pairing' },
                { id: 'own-bot:disconnect', title: 'Disconnect', description: 'Putuskan OWN BOT' },
                { id: 'own-bot:recovery', title: 'Recovery', description: 'Pulihkan koneksi OWN BOT' },
              ],
            },
          ],
        });
        return;
      }
      await this.messenger.sendText(
        sender.value,
        interaction.locale === 'id'
          ? 'BOT GRUP dipilih. Alur fitur ini belum diaktifkan.'
          : 'BOT GRUP selected. This feature flow is not enabled yet.',
      );
      return;
    }

    const selectedImageTool = parseImageTool(input);
    if (selectedImageTool) {
      const session = new ImageToolsSession();
      session.selectTool(selectedImageTool);
      this.imageToolSessions.set(sender.value, session);
      await this.promptForImageToolInput(sender.value, session, interaction.locale);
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
        ? 'BOT CLOUD — OWNER\n\nSelamat datang kembali. Pilih menu untuk melanjutkan.'
        : 'BOT CLOUD — OWNER\n\nWelcome back. Choose a menu to continue.'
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
              title: 'BOT GRUP',
              description: locale === 'id' ? 'Fitur untuk grup WhatsApp' : 'WhatsApp group features',
            },
            {
              id: 'option:OWN_BOT',
              title: 'OWN BOT',
              description: locale === 'id' ? 'Hubungkan nomor WhatsApp milikmu' : 'Connect your own WhatsApp number',
            },
          ],
        },
      ],
    });
  }

  private async sendUserChoices(to: string, locale: SupportedLocale): Promise<void> {
    await this.sendMainMenu(to, locale);
  }

  private async handleGroupAdministrationCommand(
    sender: ProviderIdentity,
    mode: 'OPEN' | 'CLOSED',
    chatJid: string | undefined,
    isGroup: boolean | undefined,
    locale: SupportedLocale | undefined,
  ): Promise<void> {
    const recipient = chatJid ?? sender.value;
    if (!isGroup || !chatJid) {
      await this.messenger.sendText(
        recipient,
        locale === 'id' ? 'Perintah ini hanya dapat digunakan di grup.' : 'This command can only be used in a group.',
      );
      return;
    }
    if (!this.groupAdministration) {
      await this.messenger.sendText(recipient, 'Group administration is not enabled in this runtime.');
      return;
    }

    try {
      await this.groupAdministration.setMessagingMode(
        createBotExecutionContext({
          botId: 'master-bot',
          botKind: 'MASTER_BOT',
          chatJid,
          isGroup: true,
          sender,
          participantIdentity: sender,
          outboundSender: this.messenger,
        }),
        mode,
      );
      await this.messenger.sendText(
        recipient,
        mode === 'CLOSED'
          ? locale === 'id'
            ? 'Grup ditutup. Hanya admin yang dapat mengirim pesan.'
            : locale === 'en'
              ? 'Group closed. Only admins can send messages.'
              : 'Grup ditutup / Group closed. Hanya admin yang dapat mengirim pesan / Only admins can send messages.'
          : locale === 'id'
            ? 'Grup dibuka. Semua anggota dapat mengirim pesan.'
            : locale === 'en'
              ? 'Group opened. All members can send messages.'
              : 'Grup dibuka / Group opened. Semua anggota dapat mengirim pesan / All members can send messages.',
      );
    } catch (error) {
      await this.messenger.sendText(recipient, error instanceof Error ? error.message : 'Group administration failed.');
    }
  }

  private async sendImageToolsMenu(to: string, locale: SupportedLocale): Promise<void> {
    await this.messenger.sendList(to, locale === 'id' ? 'Pilih Image Tools' : 'Choose an Image Tool', {
      buttonText: locale === 'id' ? 'Pilih Image Tools' : 'Choose Image Tool',
      sections: [
        {
          title: 'IMAGE TOOLS',
          rows: [
            ...LOCAL_IMAGE_TOOLS_MENU.map((tool) => ({
              id: 'image-tool:' + tool.id,
              title: tool.label,
              description: locale === 'id' ? 'Pilih alat ini' : 'Select this tool',
            })),
            {
              id: 'image-tools:cancel',
              title: locale === 'id' ? 'Batalkan' : 'Cancel',
              description: locale === 'id' ? 'Kembali ke menu utama' : 'Return to main menu',
            },
          ],
        },
      ],
    });
  }

  private async promptForImageToolInput(
    to: string,
    session: ImageToolsSession,
    locale: SupportedLocale,
  ): Promise<void> {
    const message =
      session.snapshot().state === 'WAITING_FOR_PROMPT'
        ? locale === 'id'
          ? 'Kirim prompt gambar (3–1.000 karakter).'
          : 'Send an image prompt (3–1,000 characters).'
        : locale === 'id'
          ? 'Kirim gambar yang ingin diproses.'
          : 'Send the image you want to process.';
    await this.messenger.sendText(to, message);
  }

  private async dispatchImageTool(
    to: string,
    content: proto.IMessage,
    input: string,
    session: ImageToolsSession,
    providerMessageId?: string,
  ): Promise<void> {
    if (isCancel(input)) {
      session.cancel();
      this.imageToolSessions.delete(to);
      await this.messenger.sendText(to, 'Image Tools dibatalkan.');
      return;
    }

    try {
      const snapshot = session.snapshot();
      if (snapshot.state === 'WAITING_FOR_PROMPT') {
        const prompt = session.acceptPrompt(input);
        const result = await this.imageToolProcessor.process('generator', [], prompt);
        await this.sendImageToolResult(to, result);
        this.imageToolSessions.delete(to);
        return;
      }

      if (snapshot.state === 'WAITING_FOR_IMAGE' && content.imageMessage) {
        const reportedSize = Number(content.imageMessage.fileLength ?? 0);
        if (reportedSize > DEFAULT_IMAGE_MAX_FILE_BYTES) {
          throw new Error('Image file exceeds the 10 MB maximum allowed size.');
        }
        const downloader = providerMessageId ? this.mediaDownloaders.get(providerMessageId) : undefined;
        if (!downloader) throw new Error('Image download is unavailable for this message.');
        const image = await downloader();
        session.addImage({
          buffer: image,
          mimeType: content.imageMessage.mimetype ?? 'application/octet-stream',
        });
        if (session.getSelectedTool() === 'collage') {
          if (session.snapshot().imageCount < 4) {
            await this.messenger.sendList(to, 'Kirim gambar berikutnya atau pilih aksi.', {
              buttonText: 'Pilih Aksi',
              sections: [
                {
                  title: 'IMAGE TOOLS',
                  rows: [
                    { id: 'image-tools:done', title: 'Selesai', description: 'Proses gambar yang sudah dikirim' },
                    { id: 'image-tools:cancel', title: 'Batalkan', description: 'Batalkan proses ini' },
                  ],
                },
              ],
            });
            return;
          }
          session.completeCollageInput();
        }
        const result = await this.imageToolProcessor.process(session.getSelectedTool(), session.getInput());
        await this.sendImageToolResult(to, result);
        this.imageToolSessions.delete(to);
        return;
      }

      if (snapshot.state === 'WAITING_FOR_IMAGE' && session.getSelectedTool() === 'collage' && isDone(input)) {
        session.completeCollageInput();
        const result = await this.imageToolProcessor.process(session.getSelectedTool(), session.getInput());
        await this.sendImageToolResult(to, result);
        this.imageToolSessions.delete(to);
        return;
      }

      throw new Error(
        snapshot.state === 'WAITING_FOR_IMAGE' ? 'Please send an image file.' : 'Please send a valid input.',
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Image processing failed.';
      await this.messenger.sendText(to, 'Image Tools gagal: ' + message);
      this.imageToolSessions.delete(to);
    }
  }

  private async sendImageToolResult(
    to: string,
    result: { buffer: Buffer; mimeType: string; fileName: string },
  ): Promise<void> {
    if (result.mimeType === 'application/pdf') {
      await this.messenger.sendDocument(to, result.buffer, result.fileName, result.mimeType, 'Image Tools result');
      return;
    }
    await this.messenger.sendImage(to, result.buffer, result.mimeType, 'Image Tools result');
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
        await this.messenger.sendText(sender.value, `OWN BOT QR pairing started for ${result.botId}.`);
      } catch (error) {
        await this.messenger.sendText(
          sender.value,
          `OWN BOT pairing failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        );
      }
      return;
    }
    if (action === 'own-bot:pairing-code') {
      this.pendingOwnBotMethod.set(sender.value, 'PAIRING_CODE');
      await this.messenger.sendText(sender.value, 'Send your WhatsApp number in E.164 format (e.g. +628123456789).');
      return;
    }
    const account = await this.userAccountRepository.findByIdentity(sender);
    if (!account) {
      await this.messenger.sendText(sender.value, 'User account not found.');
      return;
    }
    const ownBot = await this.ownedBotRuntime.findByUserAccountId(account.id);
    if (!ownBot) {
      await this.messenger.sendText(sender.value, 'No OWN BOT found for your account.');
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
      this.pendingOwnBotMethod.delete(sender.value);
      this.pairingRecipients.delete(account.id);
      await this.messenger.sendText(sender.value, 'OWN BOT pairing cancelled.');
      return;
    }
    if (action === 'own-bot:disconnect') {
      await this.ownedBotRuntime.disconnectBot(account.id, ownBot.id);
      await this.messenger.sendText(sender.value, 'OWN BOT disconnected.');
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
    await this.messenger.sendText(recipient, `Pairing code OWN BOT (${botId}): ${code}`);
  }
}
