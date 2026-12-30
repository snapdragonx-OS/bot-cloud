import type { proto } from '@whiskeysockets/baileys';
import type { BotOutboundSender } from '@bot-cloud/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ImageToolProcessor } from '@bot-cloud/server-core';
import { OnboardingPrivateService } from './private.service.js';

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

    await service.startTool('628111111111@s.whatsapp.net', 'image-tool:compressor', 'id');
    vi.mocked(messenger.sendText).mockClear();

    await expect(
      service.handleInput(
        '628111111111@s.whatsapp.net',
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


  it('keeps the active session when a prompt fails input validation', async () => {
    const process = vi.spyOn(ImageToolProcessor.prototype, 'process');
    const messenger = makeMessenger();
    const service = new OnboardingPrivateService(messenger);
    const recipient = '628111111111@s.whatsapp.net';

    await service.startTool(recipient, 'image-tool:generator', 'en');
    vi.mocked(messenger.sendText).mockClear();

    await expect(service.handleInput(recipient, {} as proto.IMessage, 'x', undefined, 'en')).resolves.toBe(true);

    expect(service.hasActiveSession(recipient)).toBe(true);
    expect(process).not.toHaveBeenCalled();
    expect(messenger.sendText).toHaveBeenCalledWith(
      recipient,
      'The prompt must contain 3 to 1,000 characters. Please try again.',
    );
    expect(messenger.sendText).toHaveBeenCalledWith(recipient, 'Send an image prompt (3–1,000 characters).');
  });

  it('keeps the active session when an unsupported image type is submitted', async () => {
    const messenger = makeMessenger();
    const service = new OnboardingPrivateService(messenger);
    const recipient = '628111111111@s.whatsapp.net';

    await service.startTool(recipient, 'image-tool:compressor', 'en');
    vi.mocked(messenger.sendText).mockClear();

    await expect(
      service.handleInput(
        recipient,
        { imageMessage: { fileLength: 16, mimetype: 'image/svg+xml' } } as proto.IMessage,
        '',
        async () => Buffer.from('source-image'),
        'en',
      ),
    ).resolves.toBe(true);

    expect(service.hasActiveSession(recipient)).toBe(true);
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

    await service.startTool('628111111111@s.whatsapp.net', 'image-tool:compressor', 'en');
    vi.mocked(messenger.sendText).mockClear();

    await expect(
      service.handleInput(
        '628111111111@s.whatsapp.net',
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
