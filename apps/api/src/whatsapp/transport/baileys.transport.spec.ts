import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import type makeWASocket from '@whiskeysockets/baileys';
import { WAMessageStatus, type AuthenticationState } from '@whiskeysockets/baileys';
import { describe, expect, it, vi } from 'vitest';

import {
  collectMediaWithinLimit,
  sanitizeWhatsAppReplyText,
  extractNativeFlowResponseId,
  isEligibleBaileysUpsert,
  startBaileysTransport,
  toProviderTimestampMs,
} from './baileys.transport.js';

describe('WhatsApp outbound reply sanitization', () => {
  it('replaces internal phone JIDs and LIDs without changing ordinary text', () => {
    expect(
      sanitizeWhatsAppReplyText(
        'Promoted 628111111111@s.whatsapp.net and 23545497301209@lid; done.',
      ),
    ).toBe('Promoted anggota grup and anggota grup; done.');
  });

  it('removes device-qualified JIDs and legacy c.us identities', () => {
    expect(
      sanitizeWhatsAppReplyText('Target 628111111111:4@s.whatsapp.net and 628111111111@c.us.'),
    ).toBe('Target anggota grup and anggota grup.');
  });
});

describe('Inbound media collection', () => {
  it('collects a document stream within its configured byte limit', async () => {
    const stream = new PassThrough();
    const result = collectMediaWithinLimit(stream, 32, undefined, 'document');
    stream.write(Buffer.from('%PDF-'));
    stream.end(Buffer.from('document'));

    await expect(result).resolves.toEqual(Buffer.from('%PDF-document'));
  });

  it('destroys an oversized document stream and rejects it', async () => {
    const stream = new PassThrough();
    const result = collectMediaWithinLimit(stream, 4, undefined, 'document');
    stream.end(Buffer.from('oversized'));

    await expect(result).rejects.toThrow('Inbound document exceeds the maximum allowed size.');
  });
  it('collects a video stream within its configured byte limit', async () => {
    const stream = new PassThrough();
    const result = collectMediaWithinLimit(stream, 32);
    stream.write(Buffer.from('video-'));
    stream.end(Buffer.from('bytes'));

    await expect(result).resolves.toEqual(Buffer.from('video-bytes'));
  });

  it('destroys an oversized video stream and rejects it', async () => {
    const stream = new PassThrough();
    const result = collectMediaWithinLimit(stream, 4, undefined, 'video');
    stream.end(Buffer.from('oversized'));

    await expect(result).rejects.toThrow('Inbound video exceeds the maximum allowed size.');
  });

  it('collects an audio stream within its configured byte limit', async () => {
    const stream = new PassThrough();
    const result = collectMediaWithinLimit(stream, 32, undefined, 'audio');
    stream.write(Buffer.from('voice-'));
    stream.end(Buffer.from('note'));

    await expect(result).resolves.toEqual(Buffer.from('voice-note'));
  });

  it('destroys an oversized audio stream and rejects it', async () => {
    const stream = new PassThrough();
    const result = collectMediaWithinLimit(stream, 4, undefined, 'audio');
    stream.end(Buffer.from('oversized'));

    await expect(result).rejects.toThrow('Inbound audio exceeds the maximum allowed size.');
  });

  it('aborts a pending media stream when the request signal is cancelled', async () => {
    const stream = new PassThrough();
    const controller = new AbortController();
    const result = collectMediaWithinLimit(stream, 32, controller.signal);
    controller.abort(new Error('request cancelled'));

    await expect(result).rejects.toThrow('request cancelled');
  });
});

describe('Baileys provider message timestamp', () => {
  it('converts valid Unix-second timestamps to milliseconds', () => {
    expect(toProviderTimestampMs(1_800_000_000)).toBe(1_800_000_000_000);
    expect(toProviderTimestampMs('1800000000')).toBe(1_800_000_000_000);
  });

  it('fails closed for missing, malformed, zero, negative, or unsafe timestamps', () => {
    expect(toProviderTimestampMs(undefined)).toBeUndefined();
    expect(toProviderTimestampMs('not-a-timestamp')).toBeUndefined();
    expect(toProviderTimestampMs(0)).toBeUndefined();
    expect(toProviderTimestampMs(-1)).toBeUndefined();
    expect(toProviderTimestampMs(Number.MAX_SAFE_INTEGER + 1)).toBeUndefined();
  });
});

describe('Baileys transport quoted replies', () => {
  it('rejects outbound messages without a matching inbound quote', async () => {
    const { transport } = createTransportForQuotedReply();

    await expect(transport.sendText('120363000000000000@g.us', 'unquoted output')).rejects.toThrow(
      'Outbound WhatsApp messages must quote the inbound message that triggered them.',
    );

    const quotedMessage = {
      key: { id: 'inbound-private-1', remoteJid: '628222222222@s.whatsapp.net' },
      message: { conversation: 'private input' },
    } as never;
    await expect(
      transport.runWithQuotedMessage(quotedMessage, () =>
        transport.sendText('120363000000000000@g.us', 'wrong chat output'),
      ),
    ).rejects.toThrow('Quoted inbound message chat does not match the outbound recipient.');
  });

  it('quotes buttons, lists, images, and documents with the same inbound message', async () => {
    const { socket, transport } = createTransportForQuotedReply();
    const quotedMessage = {
      key: {
        id: 'inbound-command-2',
        remoteJid: '120363000000000000@g.us',
        participant: '628222222222@s.whatsapp.net',
      },
      message: { conversation: '.gc close' },
    } as never;

    await transport.runWithQuotedMessage(quotedMessage, async () => {
      await transport.sendButtons('120363000000000000@g.us', 'Choose', [{ id: 'yes', label: 'Yes' }]);
      await transport.sendList('120363000000000000@g.us', 'Choose an option', {
        buttonText: 'Select',
        sections: [{ title: 'Options', rows: [{ id: 'one', title: 'One' }] }],
      });
      await transport.sendImage('120363000000000000@g.us', Buffer.from('image'), 'image/png', 'Image output');
      await transport.sendDocument(
        '120363000000000000@g.us',
        Buffer.from('document'),
        'result.pdf',
        'application/pdf',
        'Document output',
      );
    });

    expect(socket.sendMessage).toHaveBeenNthCalledWith(
      1,
      '120363000000000000@g.us',
      expect.objectContaining({ text: 'Choose' }),
      { quoted: quotedMessage },
    );
    expect(socket.relayMessage).toHaveBeenCalledWith(
      '120363000000000000@g.us',
      expect.any(Object),
      expect.objectContaining({ messageId: expect.any(String) }),
    );
    expect(socket.sendMessage).toHaveBeenNthCalledWith(
      2,
      '120363000000000000@g.us',
      expect.objectContaining({ image: expect.any(Buffer) }),
      { quoted: quotedMessage },
    );
    expect(socket.sendMessage).toHaveBeenNthCalledWith(
      3,
      '120363000000000000@g.us',
      expect.objectContaining({ document: expect.any(Buffer) }),
      { quoted: quotedMessage },
    );
  });

  it('quotes outbound text with the exact inbound message supplied by the current async workflow', async () => {
    const { socket, transport } = createTransportForQuotedReply();
    const quotedMessage = {
      key: {
        id: 'inbound-command-1',
        remoteJid: '120363000000000000@g.us',
        participant: '628222222222@s.whatsapp.net',
      },
      message: { conversation: '.menu' },
    } as never;

    await transport.runWithQuotedMessage(quotedMessage, async () => {
      await Promise.resolve();
      await transport.sendText('120363000000000000@g.us', 'Bot response');
    });

    expect(socket.sendMessage).toHaveBeenCalledWith(
      '120363000000000000@g.us',
      { text: 'Bot response' },
      { quoted: quotedMessage },
    );
  });
});

function createTransportForQuotedReply() {
  const ev = new EventEmitter();
  const socket = {
    ev,
    user: { id: '123456789@lid', phoneNumber: '628111111111' },
    end: vi.fn(),
    requestPairingCode: vi.fn().mockResolvedValue('ABCD-1234'),
    sendMessage: vi.fn().mockResolvedValue(undefined),
    relayMessage: vi.fn().mockResolvedValue(undefined),
    groupMetadata: vi.fn().mockResolvedValue({ participants: [] }),
    groupSettingUpdate: vi.fn().mockResolvedValue(undefined),
  } as unknown as ReturnType<typeof makeWASocket>;
  const transport = startBaileysTransport(
    {} as AuthenticationState,
    { onInboundMessage: vi.fn().mockResolvedValue(undefined) },
    'test-bot',
    7,
    () => socket,
  );
  return { socket, transport };
}

describe('Baileys transport inbound lifecycle gates', () => {
  function createTransport() {
    const ev = new EventEmitter();
    const socket = {
      ev,
      user: { id: '123456789@lid', phoneNumber: '628111111111' },
      end: vi.fn(),
      requestPairingCode: vi.fn().mockResolvedValue('ABCD-1234'),
      sendMessage: vi.fn().mockResolvedValue(undefined),
      groupMetadata: vi.fn().mockResolvedValue({ participants: [] }),
      groupSettingUpdate: vi.fn().mockResolvedValue(undefined),
    } as unknown as ReturnType<typeof makeWASocket>;
    const onInboundMessage = vi.fn().mockResolvedValue(undefined);
    const onConnection = vi.fn();
    const transport = startBaileysTransport(
      {} as AuthenticationState,
      { onInboundMessage, onConnection },
      'test-bot',
      7,
      () => socket,
    );
    return { ev, socket, transport, onInboundMessage, onConnection };
  }

  it('revokes readiness synchronously when a disconnect event is emitted', () => {
    const { ev, onConnection } = createTransport();
    let ready = true;
    onConnection.mockImplementation(() => {
      ready = false;
    });

    ev.emit('connection.update', { connection: 'close' });

    expect(ready).toBe(false);
    expect(onConnection).toHaveBeenCalledWith('close', undefined, undefined);
  });

  it('exposes the verified phone number separately from the canonical LID identity', () => {
    const { ev, onConnection } = createTransport();

    ev.emit('connection.update', { connection: 'open' });

    expect(onConnection).toHaveBeenCalledWith(
      'open',
      { provider: 'baileys', kind: 'lid', value: '123456789@lid' },
      '+628111111111',
    );
  });

  it('closes the socket and reports the cause when credential persistence fails', async () => {
    const ev = new EventEmitter();
    const socket = {
      ev,
      user: { id: '628111111111@s.whatsapp.net' },
      end: vi.fn(),
      requestPairingCode: vi.fn().mockResolvedValue('ABCD-1234'),
      sendMessage: vi.fn().mockResolvedValue(undefined),
      groupMetadata: vi.fn().mockResolvedValue({ participants: [] }),
      groupSettingUpdate: vi.fn().mockResolvedValue(undefined),
    } as unknown as ReturnType<typeof makeWASocket>;
    const failure = new Error('database write failed');
    const onCredentialsPersistenceError = vi.fn();
    const onConnection = vi.fn();
    startBaileysTransport(
      {} as AuthenticationState,
      {
        onInboundMessage: vi.fn().mockResolvedValue(undefined),
        onCredentialsUpdated: vi.fn().mockRejectedValue(failure),
        onCredentialsPersistenceError,
        onConnection,
      },
      'test-bot',
      7,
      () => socket,
    );

    ev.emit('creds.update');
    await vi.waitFor(() => expect(onCredentialsPersistenceError).toHaveBeenCalledWith(failure));
    expect(onConnection).toHaveBeenCalledWith('close', undefined, undefined);
    expect(socket.end).toHaveBeenCalledOnce();
  });

  it('revokes readiness synchronously while credential persistence is pending and restores it after durable save', async () => {
    const ev = new EventEmitter();
    const socket = {
      ev,
      user: { id: '628111111111@s.whatsapp.net' },
      end: vi.fn(),
      requestPairingCode: vi.fn().mockResolvedValue('ABCD-1234'),
      sendMessage: vi.fn().mockResolvedValue(undefined),
      groupMetadata: vi.fn().mockResolvedValue({ participants: [] }),
      groupSettingUpdate: vi.fn().mockResolvedValue(undefined),
    } as unknown as ReturnType<typeof makeWASocket>;
    let finishSave!: () => void;
    const save = vi.fn().mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finishSave = resolve;
        }),
    );
    const onCredentialsPersistencePending = vi.fn();
    const onCredentialsPersisted = vi.fn();
    startBaileysTransport(
      {} as AuthenticationState,
      {
        onInboundMessage: vi.fn().mockResolvedValue(undefined),
        onCredentialsUpdated: save,
        onCredentialsPersistencePending,
        onCredentialsPersisted,
      },
      'test-bot',
      7,
      () => socket,
    );

    ev.emit('creds.update');
    expect(onCredentialsPersistencePending).toHaveBeenCalledOnce();
    expect(onCredentialsPersisted).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(save).toHaveBeenCalledOnce());
    finishSave();
    await vi.waitFor(() => expect(onCredentialsPersisted).toHaveBeenCalledOnce());
    expect(socket.end).not.toHaveBeenCalled();
  });

  it('forwards asynchronous connection lifecycle failures to operational diagnostics', async () => {
    const ev = new EventEmitter();
    const socket = {
      ev,
      user: { id: '628111111111@s.whatsapp.net' },
      end: vi.fn(),
      requestPairingCode: vi.fn().mockResolvedValue('ABCD-1234'),
      sendMessage: vi.fn().mockResolvedValue(undefined),
      groupMetadata: vi.fn().mockResolvedValue({ participants: [] }),
      groupSettingUpdate: vi.fn().mockResolvedValue(undefined),
    } as unknown as ReturnType<typeof makeWASocket>;
    const failure = new Error('connection lifecycle persistence failed');
    const onConnectionProcessingError = vi.fn();
    startBaileysTransport(
      {} as AuthenticationState,
      {
        onInboundMessage: vi.fn().mockResolvedValue(undefined),
        onConnection: vi.fn().mockRejectedValue(failure),
        onConnectionProcessingError,
      },
      'test-bot',
      7,
      () => socket,
    );

    ev.emit('connection.update', { connection: 'open' });
    await vi.waitFor(() => expect(onConnectionProcessingError).toHaveBeenCalledWith(failure));
  });

  it('does not dispatch offline append or phone-resend requestId events', () => {
    const { ev, onInboundMessage } = createTransport();
    const messages = [
      {
        key: { id: 'old-or-resend', remoteJid: '628222222222@s.whatsapp.net', fromMe: false },
        message: { conversation: 'must not dispatch' },
        messageTimestamp: 1_800_000_000,
      },
    ];
    ev.emit('messages.upsert', { type: 'append', messages });
    ev.emit('messages.upsert', { type: 'notify', requestId: 'resend-1', messages });
    expect(onInboundMessage).not.toHaveBeenCalled();
  });

  it('attaches media downloaders only to messages that contain the matching media type', async () => {
    const { ev, onInboundMessage } = createTransport();
    ev.emit('messages.upsert', {
      type: 'notify',
      messages: [
        {
          key: { id: 'text-1', remoteJid: '628222222222@s.whatsapp.net', fromMe: false },
          message: { conversation: 'hello' },
        },
        {
          key: { id: 'video-1', remoteJid: '628222222222@s.whatsapp.net', fromMe: false },
          message: { videoMessage: { mimetype: 'video/mp4' } },
        },
        {
          key: { id: 'image-1', remoteJid: '628222222222@s.whatsapp.net', fromMe: false },
          message: { imageMessage: { mimetype: 'image/jpeg' } },
        },
        {
          key: { id: 'audio-1', remoteJid: '628222222222@s.whatsapp.net', fromMe: false },
          message: { audioMessage: { mimetype: 'audio/ogg; codecs=opus', ptt: true } },
        },
        {
          key: { id: 'quoted-audio-1', remoteJid: '628222222222@s.whatsapp.net', fromMe: false },
          message: {
            extendedTextMessage: {
              text: '@123456789 apa isi voice note ini?',
              contextInfo: { quotedMessage: { audioMessage: { mimetype: 'audio/ogg; codecs=opus', ptt: true } } },
            },
          },
        },
      ],
    });

    await vi.waitFor(() => expect(onInboundMessage).toHaveBeenCalledTimes(5));
    const textMessage = onInboundMessage.mock.calls[0]?.[0];
    const videoMessage = onInboundMessage.mock.calls[1]?.[0];
    const imageMessage = onInboundMessage.mock.calls[2]?.[0];
    const audioMessage = onInboundMessage.mock.calls[3]?.[0];
    const quotedAudioMessage = onInboundMessage.mock.calls[4]?.[0];

    expect(textMessage?.downloadImage).toBeUndefined();
    expect(textMessage?.downloadVideo).toBeUndefined();
    expect(videoMessage?.downloadVideo).toEqual(expect.any(Function));
    expect(videoMessage?.downloadImage).toBeUndefined();
    expect(imageMessage?.downloadImage).toEqual(expect.any(Function));
    expect(imageMessage?.downloadVideo).toBeUndefined();
    expect(audioMessage?.downloadAudio).toEqual(expect.any(Function));
    expect(audioMessage?.audioMimeType).toBe('audio/ogg; codecs=opus');
    expect(quotedAudioMessage?.downloadAudio).toEqual(expect.any(Function));
    expect(quotedAudioMessage?.audioMimeType).toBe('audio/ogg; codecs=opus');
    expect(textMessage?.downloadAudio).toBeUndefined();
    expect(videoMessage?.downloadAudio).toBeUndefined();
    expect(imageMessage?.downloadAudio).toBeUndefined();
  });

  it('records an outbound attempt before sending and updates it only after provider acknowledgement', async () => {
    const ev = new EventEmitter();
    const socket = {
      ev,
      user: { id: '628111111111@s.whatsapp.net' },
      end: vi.fn(),
      requestPairingCode: vi.fn().mockResolvedValue('ABCD-1234'),
      sendMessage: vi.fn().mockResolvedValue({ key: { id: 'outbound-1' } }),
      groupMetadata: vi.fn().mockResolvedValue({ participants: [] }),
      groupSettingUpdate: vi.fn().mockResolvedValue(undefined),
    } as unknown as ReturnType<typeof makeWASocket>;
    const onOutboundAttemptStarted = vi.fn().mockResolvedValue(undefined);
    const onOutboundAttemptUpdated = vi.fn().mockResolvedValue(undefined);
    const onOutboundProviderStatus = vi.fn().mockResolvedValue(undefined);
    const transport = startBaileysTransport(
      {} as AuthenticationState,
      {
        onInboundMessage: vi.fn().mockResolvedValue(undefined),
        onOutboundAttemptStarted,
        onOutboundAttemptUpdated,
        onOutboundProviderStatus,
      },
      'test-bot',
      1,
      () => socket,
    );

    const quotedMessage = {
      key: { id: 'inbound-test', remoteJid: '628222222222@s.whatsapp.net' },
      message: { conversation: 'input' },
    } as never;
    await transport.runWithQuotedMessage(quotedMessage, () =>
      transport.sendText('628222222222@s.whatsapp.net', 'private message'),
    );

    expect(onOutboundAttemptStarted).toHaveBeenCalledWith(
      expect.objectContaining({
        botId: 'test-bot',
        messageType: 'TEXT',
        attemptId: expect.any(String),
      }),
    );
    expect(onOutboundAttemptUpdated).toHaveBeenCalledWith({
      attemptId: onOutboundAttemptStarted.mock.calls[0]?.[0].attemptId,
      providerMessageId: 'outbound-1',
      outcomeAt: expect.any(Date),
    });
    expect(onOutboundProviderStatus).not.toHaveBeenCalled();

    ev.emit('messages.update', [{ key: { id: 'outbound-1' }, update: { status: WAMessageStatus.DELIVERY_ACK } }]);
    await vi.waitFor(() =>
      expect(onOutboundProviderStatus).toHaveBeenCalledWith(
        {
          botId: 'test-bot',
          providerMessageId: 'outbound-1',
          status: 'DELIVERED',
        },
        false,
      ),
    );
  });

  it('deduplicates the same READ status emitted by both Baileys receipt event streams', async () => {
    const ev = new EventEmitter();
    const socket = {
      ev,
      user: { id: '628111111111@s.whatsapp.net' },
      end: vi.fn(),
      requestPairingCode: vi.fn().mockResolvedValue('ABCD-1234'),
      sendMessage: vi.fn().mockResolvedValue({ key: { id: 'outbound-read-dedupe' } }),
      groupMetadata: vi.fn().mockResolvedValue({ participants: [] }),
      groupSettingUpdate: vi.fn().mockResolvedValue(undefined),
    } as unknown as ReturnType<typeof makeWASocket>;
    const onOutboundProviderStatus = vi.fn().mockResolvedValue(undefined);
    const transport = startBaileysTransport(
      {} as AuthenticationState,
      { onInboundMessage: vi.fn().mockResolvedValue(undefined), onOutboundProviderStatus },
      'test-bot',
      1,
      () => socket,
    );
    const quotedMessage = {
      key: { id: 'inbound-read-dedupe', remoteJid: '628222222222@s.whatsapp.net' },
      message: { conversation: 'input' },
    } as never;
    await transport.runWithQuotedMessage(quotedMessage, () =>
      transport.sendText('628222222222@s.whatsapp.net', 'response'),
    );

    ev.emit('messages.update', [{ key: { id: 'outbound-read-dedupe' }, update: { status: WAMessageStatus.READ } }]);
    ev.emit('message-receipt.update', [
      { key: { id: 'outbound-read-dedupe' }, receipt: { readTimestamp: 1_800_000_000 } },
    ]);

    await vi.waitFor(() => expect(onOutboundProviderStatus).toHaveBeenCalledOnce());
    expect(onOutboundProviderStatus).toHaveBeenCalledWith(
      {
        botId: 'test-bot',
        providerMessageId: 'outbound-read-dedupe',
        status: 'READ',
      },
      false,
    );
  });

  it('replays an early receipt for persistence without treating replay as a new provider event', async () => {
    const ev = new EventEmitter();
    let resolveSend!: (value: unknown) => void;
    const socket = {
      ev,
      user: { id: '628111111111@s.whatsapp.net' },
      end: vi.fn(),
      requestPairingCode: vi.fn().mockResolvedValue('ABCD-1234'),
      sendMessage: vi.fn().mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveSend = resolve;
          }),
      ),
      groupMetadata: vi.fn().mockResolvedValue({ participants: [] }),
      groupSettingUpdate: vi.fn().mockResolvedValue(undefined),
    } as unknown as ReturnType<typeof makeWASocket>;
    const onOutboundProviderStatus = vi.fn().mockResolvedValue(undefined);
    const transport = startBaileysTransport(
      {} as AuthenticationState,
      { onInboundMessage: vi.fn().mockResolvedValue(undefined), onOutboundProviderStatus },
      'test-bot',
      1,
      () => socket,
    );
    const quotedMessage = {
      key: { id: 'inbound-early-receipt', remoteJid: '628222222222@s.whatsapp.net' },
      message: { conversation: 'input' },
    } as never;
    const sending = transport.runWithQuotedMessage(quotedMessage, () =>
      transport.sendText('628222222222@s.whatsapp.net', 'response'),
    );
    await vi.waitFor(() => expect(socket.sendMessage).toHaveBeenCalledOnce());

    ev.emit('messages.update', [{ key: { id: 'outbound-early-receipt' }, update: { status: WAMessageStatus.READ } }]);
    await vi.waitFor(() => expect(onOutboundProviderStatus).toHaveBeenCalledOnce());
    resolveSend({ key: { id: 'outbound-early-receipt' } });
    await sending;

    expect(onOutboundProviderStatus).toHaveBeenCalledTimes(2);
    expect(onOutboundProviderStatus.mock.calls[0]?.[1]).toBe(false);
    expect(onOutboundProviderStatus.mock.calls[1]?.[1]).toBe(true);
  });

  it('accepts a late receipt update for an outbound message from a previous process', async () => {
    const ev = new EventEmitter();
    const socket = {
      ev,
      user: { id: '628111111111@s.whatsapp.net' },
      end: vi.fn(),
      requestPairingCode: vi.fn().mockResolvedValue('ABCD-1234'),
      sendMessage: vi.fn().mockResolvedValue(undefined),
      groupMetadata: vi.fn().mockResolvedValue({ participants: [] }),
      groupSettingUpdate: vi.fn().mockResolvedValue(undefined),
    } as unknown as ReturnType<typeof makeWASocket>;
    const onOutboundProviderStatus = vi.fn().mockResolvedValue(undefined);
    startBaileysTransport(
      {} as AuthenticationState,
      {
        onInboundMessage: vi.fn().mockResolvedValue(undefined),
        onOutboundProviderStatus,
      },
      'test-bot',
      1,
      () => socket,
    );

    ev.emit('message-receipt.update', [
      {
        key: { id: 'persisted-outbound-message' },
        receipt: { receiptTimestamp: 1_800_000_000 },
      },
    ]);
    await vi.waitFor(() =>
      expect(onOutboundProviderStatus).toHaveBeenCalledWith(
        {
          botId: 'test-bot',
          providerMessageId: 'persisted-outbound-message',
          status: 'DELIVERED',
        },
        false,
      ),
    );
  });

  it('keeps an ambiguous failed send as UNKNOWN and does not retry it', async () => {
    const ev = new EventEmitter();
    const socket = {
      ev,
      user: { id: '628111111111@s.whatsapp.net' },
      end: vi.fn(),
      requestPairingCode: vi.fn().mockResolvedValue('ABCD-1234'),
      sendMessage: vi.fn().mockRejectedValue(new Error('connection lost after write')),
      groupMetadata: vi.fn().mockResolvedValue({ participants: [] }),
      groupSettingUpdate: vi.fn().mockResolvedValue(undefined),
    } as unknown as ReturnType<typeof makeWASocket>;
    const onOutboundAttemptStarted = vi.fn().mockResolvedValue(undefined);
    const onOutboundAttemptUpdated = vi.fn().mockResolvedValue(undefined);
    const transport = startBaileysTransport(
      {} as AuthenticationState,
      {
        onInboundMessage: vi.fn().mockResolvedValue(undefined),
        onOutboundAttemptStarted,
        onOutboundAttemptUpdated,
      },
      'test-bot',
      1,
      () => socket,
    );

    const quotedMessage = {
      key: { id: 'inbound-test', remoteJid: '628222222222@s.whatsapp.net' },
      message: { conversation: 'input' },
    } as never;
    await expect(
      transport.runWithQuotedMessage(quotedMessage, () =>
        transport.sendText('628222222222@s.whatsapp.net', 'do not retry'),
      ),
    ).rejects.toThrow('connection lost after write');
    expect(socket.sendMessage).toHaveBeenCalledOnce();
    expect(onOutboundAttemptStarted).toHaveBeenCalledOnce();
    expect(onOutboundAttemptUpdated).toHaveBeenCalledWith(
      expect.objectContaining({
        attemptId: onOutboundAttemptStarted.mock.calls[0]?.[0].attemptId,
        failureReason: 'connection lost after write',
      }),
    );
  });

  it('does not retry a failed outbound send', async () => {
    const { socket, transport } = createTransport();
    vi.mocked(socket.sendMessage).mockRejectedValueOnce(new Error('provider send failed'));

    const quotedMessage = {
      key: { id: 'inbound-test', remoteJid: '628222222222@s.whatsapp.net' },
      message: { conversation: 'input' },
    } as never;
    await expect(
      transport.runWithQuotedMessage(quotedMessage, () => transport.sendText('628222222222@s.whatsapp.net', 'hello')),
    ).rejects.toThrow('provider send failed');

    expect(socket.sendMessage).toHaveBeenCalledOnce();
  });

  it('exposes bounded document downloads for direct and quoted PDF messages', async () => {
    const ev = new EventEmitter();
    const socket = {
      ev,
      user: { id: '628111111111@s.whatsapp.net' },
      end: vi.fn(),
      requestPairingCode: vi.fn().mockResolvedValue('ABCD-1234'),
      sendMessage: vi.fn().mockResolvedValue(undefined),
      groupMetadata: vi.fn().mockResolvedValue({ participants: [] }),
      groupSettingUpdate: vi.fn().mockResolvedValue(undefined),
    } as unknown as ReturnType<typeof makeWASocket>;
    const onInboundMessage = vi.fn().mockResolvedValue(undefined);
    const mediaDownloader = vi.fn().mockImplementation(async () => {
      const stream = new PassThrough();
      stream.end(Buffer.from('%PDF-document'));
      return stream;
    });
    startBaileysTransport(
      {} as AuthenticationState,
      { onInboundMessage },
      'test-bot',
      1,
      () => socket,
      mediaDownloader as never,
    );

    ev.emit('messages.upsert', {
      type: 'notify',
      messages: [
        {
          key: {
            id: 'direct-pdf',
            remoteJid: '120363000000000000@g.us',
            participant: '628222222222@s.whatsapp.net',
            fromMe: false,
          },
          message: { documentMessage: { mimetype: 'application/pdf', fileName: 'direct.pdf' } },
        },
        {
          key: {
            id: 'quoted-pdf',
            remoteJid: '120363000000000000@g.us',
            participant: '628222222222@s.whatsapp.net',
            fromMe: false,
          },
          message: {
            extendedTextMessage: {
              text: '@628111111111 apa isi file ini?',
              contextInfo: {
                quotedMessage: {
                  documentMessage: { mimetype: 'application/pdf', fileName: 'quoted.pdf' },
                },
              },
            },
          },
        },
      ],
    });

    await vi.waitFor(() => expect(onInboundMessage).toHaveBeenCalledTimes(2));
    const direct = onInboundMessage.mock.calls[0]?.[0];
    const quoted = onInboundMessage.mock.calls[1]?.[0];
    expect(direct.downloadDocument).toEqual(expect.any(Function));
    expect(direct.documentMimeType).toBe('application/pdf');
    expect(direct.documentFileName).toBe('direct.pdf');
    expect(quoted.downloadDocument).toEqual(expect.any(Function));
    expect(quoted.documentFileName).toBe('quoted.pdf');
    await expect(direct.downloadDocument()).resolves.toEqual(Buffer.from('%PDF-document'));
    expect(mediaDownloader).toHaveBeenCalledWith(expect.objectContaining({ fileName: 'direct.pdf' }), 'document');
  });

  it('dispatches an ordinary notify event and converts its provider timestamp once', async () => {
    const { ev, onInboundMessage } = createTransport();
    ev.emit('messages.upsert', {
      type: 'notify',
      messages: [
        {
          key: { id: 'new-1', remoteJid: '628222222222@s.whatsapp.net', fromMe: false },
          message: { conversation: 'new message' },
          messageTimestamp: 1_800_000_000,
        },
      ],
    });
    expect(onInboundMessage).toHaveBeenCalledTimes(1);
    expect(onInboundMessage.mock.calls[0]?.[0].providerTimestampMs).toBe(1_800_000_000_000);
  });
});

describe('Baileys upsert classification', () => {
  it('accepts only ordinary online notify events without a request ID', () => {
    expect(isEligibleBaileysUpsert('notify')).toBe(true);
    expect(isEligibleBaileysUpsert('append')).toBe(false);
    expect(isEligibleBaileysUpsert('notify', 'resend-1')).toBe(false);
    expect(isEligibleBaileysUpsert('notify', '')).toBe(false);
    expect(isEligibleBaileysUpsert('unknown')).toBe(false);
  });
});

describe('Baileys native-flow interactive list transport', () => {
  it('relays a single-select list with stable row IDs', async () => {
    const { socket, transport } = (() => {
      const ev = new EventEmitter();
      const socket = {
        ev,
        user: { id: '628111111111@s.whatsapp.net' },
        end: vi.fn(),
        requestPairingCode: vi.fn().mockResolvedValue('ABCD-1234'),
        sendMessage: vi.fn().mockResolvedValue(undefined),
        relayMessage: vi.fn().mockResolvedValue(undefined),
        groupMetadata: vi.fn().mockResolvedValue({ participants: [] }),
        groupSettingUpdate: vi.fn().mockResolvedValue(undefined),
      } as unknown as ReturnType<typeof makeWASocket>;
      const transport = startBaileysTransport(
        {} as AuthenticationState,
        {
          onInboundMessage: vi.fn().mockResolvedValue(undefined),
        },
        'test-bot',
        1,
        () => socket,
      );
      return { socket, transport };
    })();

    const quotedMessage = {
      key: { id: 'inbound-test', remoteJid: '628222222222@s.whatsapp.net' },
      message: { conversation: 'input' },
    } as never;
    await transport.runWithQuotedMessage(quotedMessage, () =>
      transport.sendList('628222222222@s.whatsapp.net', 'Choose a menu', {
        buttonText: 'Pilih Menu',
        sections: [
          {
            title: 'MAIN MENU',
            rows: [{ id: 'option:BOT_PRIVATE', title: 'BOT PRIVATE', description: 'Private tools' }],
          },
        ],
      }),
    );

    expect(socket.relayMessage).toHaveBeenCalledTimes(1);
    expect((socket.relayMessage as unknown as { mock: { calls: unknown[][] } }).mock.calls[0]?.[2]).toEqual(
      expect.objectContaining({ messageId: expect.any(String), additionalNodes: expect.any(Array) }),
    );
  });

  it('extracts the selected native-flow row ID without requiring plain text', () => {
    expect(
      extractNativeFlowResponseId({
        interactiveResponseMessage: {
          nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: 'option:BOT_PRIVATE' }) },
        },
      }),
    ).toBe('option:BOT_PRIVATE');

    expect(
      extractNativeFlowResponseId({
        interactiveResponseMessage: {
          nativeFlowResponseMessage: { paramsJson: JSON.stringify({ selectedRowId: 'option:OWN_BOT' }) },
        },
      }),
    ).toBe('option:OWN_BOT');
  });

  it('rejects malformed native-flow response JSON', () => {
    expect(
      extractNativeFlowResponseId({
        interactiveResponseMessage: {
          nativeFlowResponseMessage: { paramsJson: '{not-json' },
        },
      }),
    ).toBeUndefined();
  });
});
