import type { proto } from '@whiskeysockets/baileys';
import type { BotOutboundSender } from '@bot-cloud/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ImageToolProcessor } from '@bot-cloud/server-core';
import { OnboardingPrivateService, type PrivateBotSessionStore } from './private.service.js';

function makeMessenger(): BotOutboundSender {
  return {
    botId: 'owned-bot-1',
    sendText: vi.fn().mockResolvedValue(undefined),
    sendButtons: vi.fn().mockResolvedValue(undefined),
    sendList: vi.fn().mockResolvedValue(undefined),
    sendImage: vi.fn().mockResolvedValue(undefined),
    sendDocument: vi.fn().mockResolvedValue(undefined),
  };
}

const imageMessage = {
  imageMessage: { fileLength: 16, mimetype: 'image/png' },
} as proto.IMessage;

describe('OnboardingPrivateService operation responses', () => {
  afterEach(() => vi.restoreAllMocks());

  it('announces PROCESSING before delivering a successful result', async () => {
    vi.spyOn(ImageToolProcessor.prototype, 'process').mockResolvedValue({
      buffer: Buffer.from('result'),
      mimeType: 'image/png',
      fileName: 'result.png',
    });
    const messenger = makeMessenger();
    const service = new OnboardingPrivateService(messenger);

    await service.startTool('628111111111@s.whatsapp.net', 'user-1', 'image-tool:compressor', 'id');
    vi.mocked(messenger.sendText).mockClear();

    await expect(
      service.handleInput(
        '628111111111@s.whatsapp.net',
        'user-1',
        imageMessage,
        '',
        async () => Buffer.from('source-image'),
        'id',
      ),
    ).resolves.toBe(true);

    expect(messenger.sendText).toHaveBeenCalledTimes(1);
    expect(messenger.sendText).toHaveBeenCalledWith(
      '628111111111@s.whatsapp.net',
      'Permintaan sedang diproses. Mohon tunggu.',
    );
    expect(messenger.sendImage).toHaveBeenCalledWith(
      '628111111111@s.whatsapp.net',
      Buffer.from('result'),
      'image/png',
      'Image Tools result',
    );
  });

  it('does not expose Alibaba-only AI generation before its provider is configured', async () => {
    const process = vi.spyOn(ImageToolProcessor.prototype, 'process');
    const messenger = makeMessenger();
    const service = new OnboardingPrivateService(messenger);
    const recipient = '628111111111@s.whatsapp.net';

    await expect(service.startTool(recipient, 'user-1', 'image-tool:generator', 'en')).resolves.toBe(false);

    expect(service.hasActiveSession('user-1')).toBe(false);
    expect(process).not.toHaveBeenCalled();
  });

  it('keeps the active session when an unsupported image type is submitted', async () => {
    const messenger = makeMessenger();
    const service = new OnboardingPrivateService(messenger);
    const recipient = '628111111111@s.whatsapp.net';

    await service.startTool(recipient, 'user-1', 'image-tool:compressor', 'en');
    vi.mocked(messenger.sendText).mockClear();

    await expect(
      service.handleInput(
        recipient,
        'user-1',
        { imageMessage: { fileLength: 16, mimetype: 'image/svg+xml' } } as proto.IMessage,
        '',
        async () => Buffer.from('source-image'),
        'en',
      ),
    ).resolves.toBe(true);

    expect(service.hasActiveSession('user-1')).toBe(true);
    expect(messenger.sendText).toHaveBeenCalledWith(
      recipient,
      'Unsupported image type. Use JPEG, PNG, WEBP, GIF, or TIFF.',
    );
    expect(messenger.sendText).toHaveBeenCalledWith(recipient, 'Send the image you want to process.');
  });

  it('returns a safe ERROR response and rethrows the failure for internal diagnostics', async () => {
    vi.spyOn(ImageToolProcessor.prototype, 'process').mockRejectedValue(new Error('provider secret/internal detail'));
    const messenger = makeMessenger();
    const service = new OnboardingPrivateService(messenger);

    await service.startTool('628111111111@s.whatsapp.net', 'user-1', 'image-tool:compressor', 'en');
    vi.mocked(messenger.sendText).mockClear();

    await expect(
      service.handleInput(
        '628111111111@s.whatsapp.net',
        'user-1',
        imageMessage,
        '',
        async () => Buffer.from('source-image'),
        'en',
      ),
    ).rejects.toThrow('provider secret/internal detail');

    expect(messenger.sendText).toHaveBeenCalledWith(
      '628111111111@s.whatsapp.net',
      'Your request is being processed. Please wait.',
    );
    expect(messenger.sendText).toHaveBeenCalledWith(
      '628111111111@s.whatsapp.net',
      'A server or service error prevented this request from completing. Please submit a new request later.',
    );
    expect(messenger.sendText).not.toHaveBeenCalledWith(
      '628111111111@s.whatsapp.net',
      expect.stringContaining('provider secret/internal detail'),
    );
    expect(messenger.sendImage).not.toHaveBeenCalled();
  });
});


describe('BOT PRIVATE active session restoration', () => {
  it('restores only the selected tool after a process restart without restoring prompts or media', async () => {
    const records = new Map<string, string>();
    const store: PrivateBotSessionStore = {
      findActive: async (botId, userAccountId) => {
        const selectedTool = records.get(JSON.stringify([botId, userAccountId]));
        return selectedTool ? { selectedTool } : undefined;
      },
      upsertActive: async ({ botId, userAccountId, selectedTool }) => {
        records.set(JSON.stringify([botId, userAccountId]), selectedTool);
      },
      deleteActive: async (botId, userAccountId) => {
        records.delete(JSON.stringify([botId, userAccountId]));
      },
    };
    const recipient = '628111111111@s.whatsapp.net';
    const firstProcess = new OnboardingPrivateService(makeMessenger(), store);

    await firstProcess.startTool(recipient, 'user-1', 'image-tool:compressor', 'en');
    expect(records.get(JSON.stringify(['owned-bot-1', 'user-1']))).toBe('compressor');

    const process = vi.spyOn(ImageToolProcessor.prototype, 'process').mockResolvedValue({
      buffer: Buffer.from('new-result'),
      mimeType: 'image/png',
      fileName: 'new-result.png',
    });
    const restoredMessenger = makeMessenger();
    const restartedProcess = new OnboardingPrivateService(restoredMessenger, store);

    const freshImage = Buffer.from('fresh-image');
    await expect(
      restartedProcess.handleInput(
        recipient,
        'user-1',
        { imageMessage: { fileLength: freshImage.length, mimetype: 'image/png' } } as proto.IMessage,
        '',
        async () => freshImage,
        'en',
      ),
    ).resolves.toBe(true);

    expect(restoredMessenger.sendText).toHaveBeenCalledWith(
      recipient,
      'Your active Image Tools session was restored. Previously submitted prompts and images are not retained; this session is ready for new input.',
    );
    expect(process).toHaveBeenCalledWith('compressor', [{ buffer: freshImage, mimeType: 'image/png' }]);
    expect(records.has(JSON.stringify(['owned-bot-1', 'user-1']))).toBe(false);
  });
});
