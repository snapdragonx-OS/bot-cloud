import { describe, expect, it, vi } from 'vitest';

import type { InboundWhatsAppMessage } from '../transport/baileys.transport.js';
import { createMasterInboundHandler } from './master-inbound-handler.js';

describe('Master Bot ready-only inbound handler', () => {
  it('silently drops unavailable, disconnected, old-generation, and pre-boundary events before onboarding', async () => {
    const state = {
      processReady: false,
      botReady: false,
      processBoundaryMs: 100,
      botBoundaryMs: 200,
    };
    const onAccepted = vi.fn().mockResolvedValue(undefined);
    const handler = createMasterInboundHandler({
      expectedSocketGeneration: 7,
      isProcessReady: () => state.processReady,
      isBotReady: () => state.botReady,
      getProcessReadyBoundaryMs: () => state.processBoundaryMs,
      getBotReadyBoundaryMs: () => state.botBoundaryMs,
      onAccepted,
    });
    const message: InboundWhatsAppMessage = {
      botId: 'master-bot',
      socketGeneration: 7,
      providerMessageId: 'fresh-message',
      chatJid: '628222222222@s.whatsapp.net',
      isGroup: false,
      sender: { provider: 'baileys', kind: 'jid', value: '628222222222@s.whatsapp.net' },
      content: { conversation: 'hello' },
      providerTimestampMs: 201,
      receivedAt: new Date(),
    };

    await expect(handler(message)).resolves.toBeUndefined();
    state.processReady = true;
    await expect(handler(message)).resolves.toBeUndefined();
    state.botReady = true;
    await expect(handler({ ...message, socketGeneration: 6 })).resolves.toBeUndefined();
    await expect(handler({ ...message, providerTimestampMs: undefined })).resolves.toBeUndefined();
    await expect(handler({ ...message, providerTimestampMs: 200 })).resolves.toBeUndefined();
    expect(onAccepted).not.toHaveBeenCalled();
  });

  it('uses the later process/socket boundary and dispatches a demonstrably new message', async () => {
    const onAccepted = vi.fn().mockResolvedValue(undefined);
    const handler = createMasterInboundHandler({
      expectedSocketGeneration: 3,
      isProcessReady: () => true,
      isBotReady: () => true,
      getProcessReadyBoundaryMs: () => 300,
      getBotReadyBoundaryMs: () => 200,
      onAccepted,
    });
    const message: InboundWhatsAppMessage = {
      botId: 'master-bot',
      socketGeneration: 3,
      providerMessageId: 'after-ready',
      chatJid: '628222222222@s.whatsapp.net',
      isGroup: false,
      sender: { provider: 'baileys', kind: 'jid', value: '628222222222@s.whatsapp.net' },
      content: { conversation: 'new message' },
      providerTimestampMs: 301,
      receivedAt: new Date(),
    };

    await handler(message);
    expect(onAccepted).toHaveBeenCalledTimes(1);
    expect(onAccepted).toHaveBeenCalledWith(message);

    await handler({
      ...message,
      providerMessageId: 'future-dated-message',
      providerTimestampMs: Date.now() + 60_000,
    });
    expect(onAccepted).toHaveBeenCalledTimes(1);
  });
});
