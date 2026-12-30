import type { proto } from '@whiskeysockets/baileys';
import type { BotOutboundSender, SupportedLocale } from '@bot-cloud/contracts';
import {
  DEFAULT_IMAGE_MAX_FILE_BYTES,
  ImageToolProcessor,
  ImageToolsSession,
  LOCAL_IMAGE_TOOLS_MENU,
  type ImageToolId,
} from '@bot-cloud/server-core';

const supportedImageMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/tiff']);

export interface PrivateBotSessionStore {
  findActive(botId: string, userAccountId: string): Promise<{ readonly selectedTool: string } | undefined>;
  upsertActive(input: {
    readonly botId: string;
    readonly userAccountId: string;
    readonly selectedTool: string;
  }): Promise<void>;
  deleteActive(botId: string, userAccountId: string): Promise<void>;
}

class InMemoryPrivateBotSessionStore implements PrivateBotSessionStore {
  private readonly records = new Map<string, string>();

  async findActive(botId: string, userAccountId: string): Promise<{ readonly selectedTool: string } | undefined> {
    const selectedTool = this.records.get(JSON.stringify([botId, userAccountId]));
    return selectedTool ? { selectedTool } : undefined;
  }

  async upsertActive(input: {
    readonly botId: string;
    readonly userAccountId: string;
    readonly selectedTool: string;
  }): Promise<void> {
    this.records.set(JSON.stringify([input.botId, input.userAccountId]), input.selectedTool);
  }

  async deleteActive(botId: string, userAccountId: string): Promise<void> {
    this.records.delete(JSON.stringify([botId, userAccountId]));
  }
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

/**
 * Owns direct-chat BOT PRIVATE menus and image-tool interaction state.
 * Navigation is click-first; free text is accepted only when a tool explicitly
 * requires prompt input.
 */
export class OnboardingPrivateService {
  private readonly processor = new ImageToolProcessor();

  private readonly sessions = new Map<string, ImageToolsSession>();
  private readonly sessionStore: PrivateBotSessionStore;
  private readonly botId: string;

  constructor(
    private readonly messenger: BotOutboundSender,
    sessionStore?: PrivateBotSessionStore,
  ) {
    this.sessionStore = sessionStore ?? new InMemoryPrivateBotSessionStore();
    this.botId = messenger.botId;
  }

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

  async startTool(to: string, userAccountId: string, input: string, locale: SupportedLocale): Promise<boolean> {
    const selected = parseImageTool(input);
    if (!selected) return false;
    await this.sessionStore.upsertActive({ botId: this.botId, userAccountId, selectedTool: selected });
    const session = new ImageToolsSession();
    session.selectTool(selected);
    this.sessions.set(userAccountId, session);
    await this.promptForInput(to, session, locale);
    return true;
  }

  hasActiveSession(userAccountId: string): boolean {
    return this.sessions.has(userAccountId);
  }

  private async restoreSession(
    to: string,
    userAccountId: string,
    locale: SupportedLocale,
  ): Promise<ImageToolsSession | undefined> {
    const active = this.sessions.get(userAccountId);
    if (active) return active;
    const persisted = await this.sessionStore.findActive(this.botId, userAccountId);
    if (!persisted) return undefined;
    const selected = parseImageTool(`image-tool:${persisted.selectedTool}`);
    if (!selected) {
      await this.sessionStore.deleteActive(this.botId, userAccountId);
      return undefined;
    }
    const restored = new ImageToolsSession();
    restored.selectTool(selected);
    this.sessions.set(userAccountId, restored);
    await this.messenger.sendText(
      to,
      locale === 'en'
        ? 'Your active Image Tools session was restored. Previously submitted prompts and images are not retained; this session is ready for new input.'
        : 'Sesi Image Tools aktif berhasil dipulihkan. Prompt dan gambar yang dikirim sebelumnya tidak disimpan; sesi ini siap menerima input baru.',
    );
    await this.promptForInput(to, restored, locale);
    return restored;
  }

  private async clearSession(userAccountId: string): Promise<void> {
    await this.sessionStore.deleteActive(this.botId, userAccountId);
    this.sessions.delete(userAccountId);
  }

  async handleInput(
    to: string,
    userAccountId: string,
    content: proto.IMessage,
    input: string,
    downloadImage?: () => Promise<Buffer>,
    locale: SupportedLocale = 'id',
  ): Promise<boolean> {
    const session = await this.restoreSession(to, userAccountId, locale);
    if (!session) return false;

    if (isCancel(input)) {
      session.cancel();
      await this.clearSession(userAccountId);
      await this.messenger.sendText(to, locale === 'en' ? 'Image Tools request cancelled.' : 'Image Tools dibatalkan.');
      return true;
    }

    const snapshot = session.snapshot();

    // Invalid user input is not a service failure. Keep the active click-first
    // session so the user can correct the input without selecting the tool again.
    if (snapshot.state === 'WAITING_FOR_PROMPT') {
      const prompt = input.trim();
      if (prompt.length < 3 || prompt.length > 1_000) {
        await this.sendInputError(
          to,
          userAccountId,
          locale,
          locale === 'en'
            ? 'The prompt must contain 3 to 1,000 characters. Please try again.'
            : 'Prompt harus berisi 3 sampai 1.000 karakter. Silakan coba lagi.',
        );
        return true;
      }
    } else if (snapshot.state === 'WAITING_FOR_IMAGE') {
      if (session.getSelectedTool() === 'collage' && isDone(input)) {
        if (snapshot.imageCount < 2) {
          await this.sendInputError(
            to,
            userAccountId,
            locale,
            locale === 'en'
              ? 'Collage Maker needs at least two images. Send another image or cancel.'
              : 'Collage Maker memerlukan minimal dua gambar. Kirim gambar lagi atau batalkan.',
          );
          return true;
        }
      } else if (!content.imageMessage) {
        await this.sendInputError(
          to,
          userAccountId,
          locale,
          locale === 'en' ? 'Please send a supported image file.' : 'Silakan kirim berkas gambar yang didukung.',
        );
        return true;
      } else {
        const reportedSize = Number(content.imageMessage.fileLength ?? 0);
        const mimeType = content.imageMessage.mimetype ?? '';
        if (reportedSize > DEFAULT_IMAGE_MAX_FILE_BYTES) {
          await this.sendInputError(
            to,
            userAccountId,
            locale,
            locale === 'en'
              ? 'The image exceeds the 10 MB size limit. Please send a smaller image.'
              : 'Ukuran gambar melebihi batas 10 MB. Silakan kirim gambar yang lebih kecil.',
          );
          return true;
        }
        if (!supportedImageMimeTypes.has(mimeType)) {
          await this.sendInputError(
            to,
            userAccountId,
            locale,
            locale === 'en'
              ? 'Unsupported image type. Use JPEG, PNG, WEBP, GIF, or TIFF.'
              : 'Jenis gambar tidak didukung. Gunakan JPEG, PNG, WEBP, GIF, atau TIFF.',
          );
          return true;
        }
        if (!downloadImage) {
          await this.sendInputError(
            to,
            userAccountId,
            locale,
            locale === 'en'
              ? 'The image could not be downloaded. Please send it again.'
              : 'Gambar tidak dapat diunduh. Silakan kirim ulang.',
          );
          return true;
        }
      }
    }

    try {
      if (snapshot.state === 'WAITING_FOR_PROMPT') {
        const prompt = session.acceptPrompt(input);
        await this.sendProcessing(to, locale);
        const result = await this.processor.process('generator', [], prompt);
        await this.clearSession(userAccountId);
        await this.sendResult(to, result);
        return true;
      }

      if (snapshot.state === 'WAITING_FOR_IMAGE' && content.imageMessage && downloadImage) {
        const isCollage = session.getSelectedTool() === 'collage';
        if (!isCollage) await this.sendProcessing(to, locale);
        const image = await downloadImage();
        if (image.length > DEFAULT_IMAGE_MAX_FILE_BYTES) {
          await this.sendInputError(
            to,
            userAccountId,
            locale,
            locale === 'en'
              ? 'The downloaded image exceeds the 10 MB size limit. Please send a smaller image.'
              : 'Ukuran gambar yang diunduh melebihi batas 10 MB. Silakan kirim gambar yang lebih kecil.',
          );
          return true;
        }
        session.addImage({
          buffer: image,
          mimeType: content.imageMessage.mimetype ?? 'application/octet-stream',
        });
        if (isCollage) {
          if (session.snapshot().imageCount < 4) {
            await this.messenger.sendList(
              to,
              locale === 'en' ? 'Send another image or choose an action.' : 'Kirim gambar berikutnya atau pilih aksi.',
              {
                buttonText: locale === 'en' ? 'Choose Action' : 'Pilih Aksi',
                sections: [
                  {
                    title: 'IMAGE TOOLS',
                    rows: [
                      {
                        id: 'image-tools:done',
                        title: locale === 'en' ? 'Done' : 'Selesai',
                        description: locale === 'en' ? 'Process the images sent' : 'Proses gambar yang sudah dikirim',
                      },
                      {
                        id: 'image-tools:cancel',
                        title: locale === 'en' ? 'Cancel' : 'Batalkan',
                        description: locale === 'en' ? 'Cancel this request' : 'Batalkan proses ini',
                      },
                    ],
                  },
                ],
              },
            );
            return true;
          }
          session.completeCollageInput();
        }
        if (isCollage) await this.sendProcessing(to, locale);
        const result = await this.processor.process(session.getSelectedTool(), session.getInput());
        await this.clearSession(userAccountId);
        await this.sendResult(to, result);
        return true;
      }

      if (snapshot.state === 'WAITING_FOR_IMAGE' && session.getSelectedTool() === 'collage' && isDone(input)) {
        session.completeCollageInput();
        await this.sendProcessing(to, locale);
        const result = await this.processor.process(session.getSelectedTool(), session.getInput());
        await this.clearSession(userAccountId);
        await this.sendResult(to, result);
        return true;
      }

      await this.sendInputError(
        to,
        userAccountId,
        locale,
        locale === 'en'
          ? 'Please follow the requested input for this tool.'
          : 'Silakan ikuti format input untuk alat ini.',
      );
      return true;
    } catch (error) {
      await this.clearSession(userAccountId);
      await this.messenger.sendText(
        to,
        locale === 'en'
          ? 'A server or service error prevented this request from completing. Please submit a new request later.'
          : 'Terjadi kesalahan pada server atau layanan sehingga permintaan tidak dapat diselesaikan. ' +
              'Silakan ajukan permintaan baru nanti.',
      );
      // Preserve the failure for the inbound runtime's internal operational logger.
      throw error;
    }
  }

  private async sendInputError(
    to: string,
    userAccountId: string,
    locale: SupportedLocale,
    message: string,
  ): Promise<void> {
    await this.messenger.sendText(to, message);
    const session = this.sessions.get(userAccountId);
    if (session) await this.promptForInput(to, session, locale);
  }

  private async sendProcessing(to: string, locale: SupportedLocale): Promise<void> {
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
