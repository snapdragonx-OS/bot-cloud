import { describe, expect, it, vi } from 'vitest';

import type { ProviderIdentity } from '@bot-cloud/contracts';

import { WhatsAppInboundPipeline } from './whatsapp-inbound-pipeline.js';

const owner: ProviderIdentity = {
  provider: 'baileys',
  kind: 'jid',
  value: '6281234567890@s.whatsapp.net',
};
const user: ProviderIdentity = {
  provider: 'baileys',
  kind: 'lid',
  value: '12345678901234@lid',
};

describe('WhatsAppInboundPipeline', () => {
  it('routes an owner to locale selection before the owner flow', async () => {
    const dispatch = vi.fn().mockResolvedValue(undefined);
    const pipeline = new WhatsAppInboundPipeline({
      getRegisteredOwnerIdentities: async () => [owner],
      getSenderState: async () => ({ isAlreadyEnrolled: true }),
      dispatch,
    });

    const result = await pipeline.handle({
      providerMessageId: 'message-1',
      sender: owner,
      content: { text: 'hello' },
      receivedAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    expect(result.interaction).toEqual({ next: 'SELECT_LOCALE', role: 'OWNER' });
    expect(dispatch).toHaveBeenCalledOnce();
  });

  it('routes an enrolled user using the saved locale', async () => {
    const dispatch = vi.fn().mockResolvedValue(undefined);
    const pipeline = new WhatsAppInboundPipeline({
      getRegisteredOwnerIdentities: async () => [owner],
      getSenderState: async () => ({ savedLocale: 'id', isAlreadyEnrolled: true }),
      dispatch,
    });

    const result = await pipeline.handle({
      providerMessageId: 'message-2',
      sender: user,
      content: { text: 'halo' },
      receivedAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    expect(result.interaction).toEqual({ next: 'USER_HOME', role: 'USER', locale: 'id' });
  });

  it('does not dispatch the same provider message twice', async () => {
    const dispatch = vi.fn().mockResolvedValue(undefined);
    const pipeline = new WhatsAppInboundPipeline({
      getRegisteredOwnerIdentities: async () => [],
      getSenderState: async () => ({ savedLocale: 'en', isAlreadyEnrolled: false }),
      dispatch,
    });
    const message = {
      providerMessageId: 'message-3',
      sender: user,
      content: { text: 'hello' },
      receivedAt: new Date('2026-01-01T00:00:00.000Z'),
    };

    expect((await pipeline.handle(message)).status).toBe('dispatched');
    expect((await pipeline.handle(message)).status).toBe('duplicate');
    expect(dispatch).toHaveBeenCalledOnce();
  });


  it('validates the configured in-memory duplicate-suppression capacity', () => {
    expect(
      () =>
        new WhatsAppInboundPipeline({
          getRegisteredOwnerIdentities: async () => [],
          getSenderState: async () => ({ isAlreadyEnrolled: false }),
          dispatch: vi.fn().mockResolvedValue(undefined),
          maxRememberedMessageIds: 0,
        }),
    ).toThrow('positive safe integer');
    expect(
      () =>
        new WhatsAppInboundPipeline({
          getRegisteredOwnerIdentities: async () => [],
          getSenderState: async () => ({ isAlreadyEnrolled: false }),
          dispatch: vi.fn().mockResolvedValue(undefined),
          maxRememberedMessageIds: Number.NaN,
        }),
    ).toThrow('positive safe integer');
  });

  it('keeps duplicate suppression bounded by evicting the oldest remembered ID', async () => {
    const dispatch = vi.fn().mockResolvedValue(undefined);
    const pipeline = new WhatsAppInboundPipeline({
      getRegisteredOwnerIdentities: async () => [],
      getSenderState: async () => ({ savedLocale: 'en', isAlreadyEnrolled: false }),
      dispatch,
      maxRememberedMessageIds: 1,
    });
    const first = {
      providerMessageId: 'bounded-1',
      sender: user,
      content: { text: 'first' },
      receivedAt: new Date(),
    };
    const second = {
      providerMessageId: 'bounded-2',
      sender: user,
      content: { text: 'second' },
      receivedAt: new Date(),
    };

    await pipeline.handle(first);
    await pipeline.handle(second);
    expect((await pipeline.handle(first)).status).toBe('dispatched');
    expect(dispatch).toHaveBeenCalledTimes(3);
  });

  it('does not replay an accepted inbound event after dispatch fails', async () => {
    const dispatch = vi.fn().mockRejectedValueOnce(new Error('dispatch failed')).mockResolvedValue(undefined);
    const pipeline = new WhatsAppInboundPipeline({
      getRegisteredOwnerIdentities: async () => [],
      getSenderState: async () => ({ savedLocale: 'en', isAlreadyEnrolled: false }),
      dispatch,
    });
    const message = {
      providerMessageId: 'message-4',
      sender: user,
      content: { text: 'hello' },
      receivedAt: new Date('2026-01-01T00:00:00.000Z'),
    };

    await expect(pipeline.handle(message)).rejects.toThrow('dispatch failed');
    expect((await pipeline.handle(message)).status).toBe('duplicate');
    expect(dispatch).toHaveBeenCalledOnce();
  });
});
