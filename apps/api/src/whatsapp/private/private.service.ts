import type { proto } from '@whiskeysockets/baileys';
import type { BotOutboundSender, SupportedLocale } from '@bot-cloud/contracts';
import {
  DEFAULT_IMAGE_MAX_FILE_BYTES,
  ImageToolProcessor,
  ImageToolsSession,
  LOCAL_IMAGE_TOOLS_MENU,
  type ImageToolId,
} from '@bot-cloud/server-core';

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

/**
 * Owns direct-chat BOT PRIVATE menus and image-tool interaction state.
 * Navigation is click-first; free text is accepted only when a tool explicitly
 * requires prompt input.
 */
export class OnboardingPrivateService {
  private readonly sessions = new Map<string, ImageToolsSession>();
  private readonly processor = new ImageToolProcessor();

  constructor(private readonly messenger: BotOutboundSender) {}

  async showMenu(to: string, locale: SupportedLocale): Promise<void> {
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
              title: locale === 'id' ? 'Kembali ke Menu Utama' : 'Back to Main Menu',
              description: locale === 'id' ? 'Kembali ke pilihan utama' : 'Return to the main menu',
            },
          ],
        },
      ],
    });
  }

  async startTool(to: string, input: string, locale: SupportedLocale): Promise<boolean> {
    const selected = parseImageTool(input);
    if (!selected) return false;
    const session = new ImageToolsSession();
    session.selectTool(selected);
    this.sessions.set(to, session);
    await this.promptForInput(to, session, locale);
    return true;
  }

  hasActiveSession(to: string): boolean {
    return this.sessions.has(to);
  }

  async handleInput(
    to: string,
    content: proto.IMessage,
    input: string,
    downloadImage?: () => Promise<Buffer>,
    locale?: SupportedLocale,
  ): Promise<boolean> {
    const session = this.sessions.get(to);
    if (!session) return false;

    if (isCancel(input)) {
      session.cancel();
      this.sessions.delete(to);
      await this.messenger.sendText(to, 'Image Tools dibatalkan.');
      return true;
    }

    try {
      const snapshot = session.snapshot();
      if (snapshot.state === 'WAITING_FOR_PROMPT') {
        const prompt = session.acceptPrompt(input);
        await this.sendProcessing(to, locale);
        const result = await this.processor.process('generator', [], prompt);
        await this.sendResult(to, result);
        this.sessions.delete(to);
        return true;
      }

      if (snapshot.state === 'WAITING_FOR_IMAGE' && content.imageMessage) {
        const reportedSize = Number(content.imageMessage.fileLength ?? 0);
        if (reportedSize > DEFAULT_IMAGE_MAX_FILE_BYTES) {
          throw new Error('Image file exceeds the 10 MB maximum allowed size.');
        }
        if (!downloadImage) throw new Error('Image download is unavailable for this message.');
        const isCollage = session.getSelectedTool() === 'collage';
        if (!isCollage) await this.sendProcessing(to, locale);
        const image = await downloadImage();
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
            return true;
          }
          session.completeCollageInput();
        }
        if (isCollage) await this.sendProcessing(to, locale);
        const result = await this.processor.process(session.getSelectedTool(), session.getInput());
        await this.sendResult(to, result);
        this.sessions.delete(to);
        return true;
      }

      if (snapshot.state === 'WAITING_FOR_IMAGE' && session.getSelectedTool() === 'collage' && isDone(input)) {
        session.completeCollageInput();
        await this.sendProcessing(to, locale);
        const result = await this.processor.process(session.getSelectedTool(), session.getInput());
        await this.sendResult(to, result);
        this.sessions.delete(to);
        return true;
      }

      throw new Error(
        snapshot.state === 'WAITING_FOR_IMAGE' ? 'Please send an image file.' : 'Please send a valid input.',
      );
    } catch (error) {
      this.sessions.delete(to);
      await this.messenger.sendText(
        to,
        locale === 'en'
          ? 'A server or service error prevented this request from completing. Please submit a new request later.'
          : 'Terjadi kesalahan pada server atau layanan sehingga permintaan tidak dapat diselesaikan. Silakan ajukan permintaan baru nanti.',
      );
      // Preserve the failure for the inbound runtime's internal operational logger.
      throw error;
    }
  }

  private async sendProcessing(to: string, locale?: SupportedLocale): Promise<void> {
    await this.messenger.sendText(
      to,
      locale === 'en' ? 'Your request is being processed. Please wait.' : 'Permintaan sedang diproses. Mohon tunggu.',
    );
  }

  private async promptForInput(to: string, session: ImageToolsSession, locale: SupportedLocale): Promise<void> {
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

  private async sendResult(to: string, result: { buffer: Buffer; mimeType: string; fileName: string }): Promise<void> {
    if (result.mimeType === 'application/pdf') {
      await this.messenger.sendDocument(to, result.buffer, result.fileName, result.mimeType, 'Image Tools result');
      return;
    }
    await this.messenger.sendImage(to, result.buffer, result.mimeType, 'Image Tools result');
  }
}
