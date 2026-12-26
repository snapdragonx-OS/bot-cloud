import type { proto } from '@whiskeysockets/baileys';
import type { ProviderIdentity, SupportedLocale } from '@bot-cloud/contracts';
import {
  IMAGE_TOOLS_MENU,
  DEFAULT_IMAGE_MAX_FILE_BYTES,
  ImageToolProcessor,
  ImageToolsSession,
  WhatsAppInboundPipeline,
  resolveInitialInteraction,
  type ImageToolId,
  type InitialInteraction,
} from '@bot-cloud/server-core';

import type { InboundWhatsAppMessage } from './baileys.transport.js';

export interface OnboardingMessenger {
  sendText(to: string, text: string): Promise<void>;
  sendButtons(
    to: string,
    text: string,
    buttons: readonly { readonly id: string; readonly label: string }[],
  ): Promise<void>;
  sendImage(to: string, image: Buffer, mimeType: string, caption?: string): Promise<void>;
  sendDocument(to: string, document: Buffer, fileName: string, mimeType: string, caption?: string): Promise<void>;
}

function readText(message: proto.IMessage): string {
  return (
    message.conversation ??
    message.extendedTextMessage?.text ??
    message.buttonsResponseMessage?.selectedButtonId ??
    message.templateButtonReplyMessage?.selectedId ??
    message.listResponseMessage?.singleSelectReply?.selectedRowId ??
    ''
  ).trim();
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
  const match = value.match(/^OPTION:(BOT_PRIVATE|BOT_GRUP|OWN_BOT)$/);
  if (match) return match[1];
  return ['BOT_PRIVATE', 'BOT_GRUP', 'OWN_BOT'].includes(value) ? value : undefined;
}

function parseImageTool(input: string): ImageToolId | undefined {
  const value = input.trim().toLowerCase();
  if (!value.startsWith('image-tool:')) return undefined;
  const selected = value.slice('image-tool:'.length);
  return IMAGE_TOOLS_MENU.some((tool) => tool.id === selected) ? (selected as ImageToolId) : undefined;
}

function isCancel(input: string): boolean {
  return ['cancel', 'batal', 'image-tools:cancel'].includes(input.trim().toLowerCase());
}

function isDone(input: string): boolean {
  return ['done', 'selesai', 'image-tools:done'].includes(input.trim().toLowerCase());
}

/**
 * Live onboarding orchestration. Locale and enrollment state are intentionally
 * in-memory until the account/locale repository is connected to PostgreSQL.
 */
export class WhatsAppOnboardingService {
  private readonly locales = new Map<string, SupportedLocale>();
  private readonly enrolledUsers = new Set<string>();
  private readonly ownerIdentities: readonly ProviderIdentity[];
  private readonly pipeline: WhatsAppInboundPipeline<proto.IMessage>;
  private readonly imageToolSessions = new Map<string, ImageToolsSession>();
  private readonly imageToolProcessor = new ImageToolProcessor();
  private readonly mediaDownloaders = new Map<string, () => Promise<Buffer>>();

  constructor(
    ownerPhoneNumber: string,
    private readonly messenger: OnboardingMessenger,
  ) {
    const normalizedNumber = ownerPhoneNumber.replace(/\D/g, '');
    this.ownerIdentities = [{ provider: 'baileys', kind: 'jid', value: `${normalizedNumber}@s.whatsapp.net` }];

    this.pipeline = new WhatsAppInboundPipeline<proto.IMessage>({
      getRegisteredOwnerIdentities: async () => this.ownerIdentities,
      getSenderState: async (sender) => {
        const savedLocale = this.locales.get(sender.value);
        return {
          ...(savedLocale ? { savedLocale } : {}),
          isAlreadyEnrolled: this.enrolledUsers.has(sender.value),
        };
      },
      dispatch: async (interaction, message) => {
        await this.dispatch(interaction, message.sender, message.content, message.providerMessageId);
      },
    });
  }

  async handle(message: InboundWhatsAppMessage): Promise<void> {
    if (message.downloadImage) this.mediaDownloaders.set(message.providerMessageId, message.downloadImage);
    try {
      await this.pipeline.handle({
        providerMessageId: message.providerMessageId,
        sender: message.sender,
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
  ): Promise<void> {
    const input = readText(content);
    const activeImageSession = this.imageToolSessions.get(sender.value);

    if (activeImageSession) {
      await this.dispatchImageTool(sender.value, content, input, activeImageSession, providerMessageId);
      return;
    }

    if (interaction.next === 'SELECT_LOCALE') {
      const locale = parseLocale(input);
      if (!locale) {
        await this.messenger.sendButtons(sender.value, 'Pilih bahasa / Choose your language', [
          { id: 'locale:id', label: 'Bahasa Indonesia (ID)' },
          { id: 'locale:en', label: 'English (EN)' },
        ]);
        return;
      }

      this.locales.set(sender.value, locale);
      const next = resolveInitialInteraction(
        sender,
        this.ownerIdentities,
        locale,
        this.enrolledUsers.has(sender.value),
      );
      await this.dispatch(next, sender, content);
      return;
    }

    if (interaction.next === 'OWNER_FLOW') {
      await this.messenger.sendText(
        sender.value,
        interaction.locale === 'id'
          ? 'Identitas OWNER terverifikasi. Jalur OWNER Bot Cloud aktif.'
          : 'OWNER identity verified. The Bot Cloud OWNER path is active.',
      );
      return;
    }

    if (interaction.next === 'USER_FIRST_CONTACT') {
      this.enrolledUsers.add(sender.value);
      await this.sendUserChoices(sender.value, interaction.locale);
      return;
    }

    const selectedOption = parseOption(input);
    if (selectedOption) {
      if (selectedOption === 'BOT_PRIVATE') {
        await this.sendImageToolsMenu(sender.value, interaction.locale);
        return;
      }
      await this.messenger.sendText(
        sender.value,
        interaction.locale === 'id'
          ? `Pilihan ${selectedOption} diterima. Alur fitur ini belum diaktifkan.`
          : `${selectedOption} selected. This feature flow is not enabled yet.`,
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

    await this.sendUserChoices(sender.value, interaction.locale);
  }

  private async sendUserChoices(to: string, locale: SupportedLocale): Promise<void> {
    await this.messenger.sendButtons(
      to,
      locale === 'id' ? 'Hi, mau di mulai dimana ?' : 'Hi, where would you like to start?',
      [
        { id: 'option:BOT_PRIVATE', label: 'BOT PRIVATE' },
        { id: 'option:BOT_GRUP', label: 'BOT GRUP' },
        { id: 'option:OWN_BOT', label: 'OWN BOT' },
      ],
    );
  }

  private async sendImageToolsMenu(to: string, locale: SupportedLocale): Promise<void> {
    const suffix = locale === 'id' ? 'Pilih Image Tools' : 'Choose an Image Tool';
    await this.messenger.sendButtons(
      to,
      suffix + '. Kirim \"batal\" kapan saja untuk membatalkan.',
      IMAGE_TOOLS_MENU.map((tool) => ({ id: 'image-tool:' + tool.id, label: tool.label })),
    );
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
            await this.messenger.sendText(to, 'Kirim gambar berikutnya atau ketik \"selesai\".');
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
}
