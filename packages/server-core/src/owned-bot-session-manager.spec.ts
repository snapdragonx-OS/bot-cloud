import { describe, expect, it, vi } from 'vitest';
import type { BotOutboundSender } from '@bot-cloud/contracts';

import { OwnedBotSessionManager, type BotSessionAdapter } from './index.js';

function makeSender(botId: string): BotOutboundSender {
  return {
    botId,
    sendText: vi.fn().mockResolvedValue(undefined),
    sendButtons: vi.fn().mockResolvedValue(undefined),
    sendImage: vi.fn().mockResolvedValue(undefined),
    sendDocument: vi.fn().mockResolvedValue(undefined),
  };
}

function makeAdapter(): BotSessionAdapter {
  return {
    startSession: vi.fn(async (botId) => makeSender(botId)),
    stopSession: vi.fn().mockResolvedValue(undefined),
    startPairing: vi.fn().mockResolvedValue(undefined),
    cancelPairing: vi.fn().mockResolvedValue(undefined),
  };
}

describe('Phase 4 OwnedBotSessionManager & Dual Pairing', () => {
  it('manages multiple independent OWN BOT sessions without cross-bot interference', async () => {
    const adapter = makeAdapter();
    const manager = new OwnedBotSessionManager(adapter);

    const s1 = await manager.startSession('own-1');
    const s2 = await manager.startSession('own-2');
    expect(s1.botId).toBe('own-1');
    expect(s2.botId).toBe('own-2');
    expect(manager.getSession('own-1')?.status).toBe('STARTING');
    expect(manager.getSession('own-2')?.status).toBe('STARTING');
    manager.markConnected('own-1', s1);
    manager.markConnected('own-2', s2);

    // Stopping own-1 does not affect own-2
    await manager.stopSession('own-1');
    expect(manager.getSession('own-1')?.status).toBe('STOPPED');
    expect(manager.getSession('own-2')?.status).toBe('CONNECTED');

    // Reconnecting own-1 restores own-1 independently
    const reconnected = await manager.reconnectSession('own-1');
    manager.markConnected('own-1', reconnected);
    expect(manager.getSession('own-1')?.status).toBe('CONNECTED');
    expect(manager.getSession('own-2')?.status).toBe('CONNECTED');
  });

  it('prevents duplicate active sessions and rejects cross-bot senders', async () => {
    const adapter = makeAdapter();
    const manager = new OwnedBotSessionManager(adapter);

    const sender = await manager.startSession('own-1');
    manager.markConnected('own-1', sender);
    await expect(manager.startSession('own-1')).rejects.toThrow(/already has an active session/);

    const badAdapter: BotSessionAdapter = {
      ...makeAdapter(),
      startSession: vi.fn(async () => makeSender('master-bot')),
    };
    const badManager = new OwnedBotSessionManager(badAdapter);
    await expect(badManager.startSession('own-1')).rejects.toThrow(/Cross-bot sender mismatch/);
  });

  it('handles auth failure and dual pairing lifecycle (QR_CODE & PAIRING_CODE)', async () => {
    const adapter = makeAdapter();
    const manager = new OwnedBotSessionManager(adapter);
    const future = new Date(Date.now() + 60_000);

    await manager.startPairing({ botId: 'own-1', userAccountId: 'u1', method: 'QR_CODE', expiresAt: future });
    await expect(
      manager.startPairing({
        botId: 'own-1',
        userAccountId: 'u1',
        method: 'PAIRING_CODE',
        phoneNumber: '+62811',
        expiresAt: future,
      }),
    ).rejects.toThrow(/Pairing already in progress/);

    expect(manager.completePairing('own-1').status).toBe('COMPLETED');

    await manager.startPairing({
      botId: 'own-2',
      userAccountId: 'u2',
      method: 'PAIRING_CODE',
      phoneNumber: '+62822',
      expiresAt: future,
    });
    expect((await manager.cancelPairing('own-2')).status).toBe('CANCELLED');

    await manager.startSession('own-2');
    await manager.handleAuthFailure('own-2');
    expect(manager.getSession('own-2')?.status).toBe('AUTH_FAILED');
  });

  it('preserves the pairing expiry timer while reconnecting a transport', async () => {
    vi.useFakeTimers();
    try {
      const manager = new OwnedBotSessionManager(makeAdapter());
      await manager.startPairing({
        botId: 'own-reconnect-pairing',
        userAccountId: 'u1',
        method: 'QR_CODE',
        expiresAt: new Date(Date.now() + 20),
      });
      await manager.startSession('own-reconnect-pairing');
      await manager.reconnectSession('own-reconnect-pairing');

      await vi.advanceTimersByTimeAsync(21);
      expect(manager.getPairing('own-reconnect-pairing')?.status).toBe('EXPIRED');
    } finally {
      vi.useRealTimers();
    }
  });

  it('disposes session, pairing, expiry, and adapter generation state permanently', async () => {
    const adapter = makeAdapter();
    adapter.disposeSession = vi.fn().mockResolvedValue(undefined);
    const manager = new OwnedBotSessionManager(adapter);
    const future = new Date(Date.now() + 60_000);

    await manager.startPairing({ botId: 'own-dispose', userAccountId: 'u1', method: 'QR_CODE', expiresAt: future });
    await manager.startSession('own-dispose');
    await manager.disposeSession('own-dispose');

    expect(adapter.disposeSession).toHaveBeenCalledWith('own-dispose');
    expect(manager.getSession('own-dispose')).toBeUndefined();
    expect(manager.getPairing('own-dispose')).toBeUndefined();
  });

  it('preserves session and pairing state when adapter disposal fails, then clears after retry succeeds', async () => {
    const adapter = makeAdapter();
    adapter.disposeSession = vi
      .fn()
      .mockRejectedValueOnce(new Error('socket close failed'))
      .mockResolvedValue(undefined);
    const manager = new OwnedBotSessionManager(adapter);
    await manager.startPairing({
      botId: 'own-dispose-failure',
      userAccountId: 'u1',
      method: 'QR_CODE',
      expiresAt: new Date(Date.now() + 60_000),
    });
    await manager.startSession('own-dispose-failure');

    await expect(manager.disposeSession('own-dispose-failure')).rejects.toThrow(/socket close failed/);
    expect(manager.getSession('own-dispose-failure')?.status).toBe('STARTING');
    expect(manager.getPairing('own-dispose-failure')?.status).toBe('PENDING');

    await manager.disposeSession('own-dispose-failure');
    expect(manager.getSession('own-dispose-failure')).toBeUndefined();
    expect(manager.getPairing('own-dispose-failure')).toBeUndefined();
  });

  it('rejects a slow pairing start when expiry or cancellation wins the race', async () => {
    let releaseStart: (() => void) | undefined;
    const adapter = makeAdapter();
    adapter.startPairing = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          releaseStart = resolve;
        }),
    );
    const manager = new OwnedBotSessionManager(adapter);
    vi.useFakeTimers();
    try {
      const start = manager.startPairing({
        botId: 'own-slow',
        userAccountId: 'u1',
        method: 'QR_CODE',
        expiresAt: new Date(Date.now() + 10),
      });
      await vi.advanceTimersByTimeAsync(20);
      releaseStart?.();
      await expect(start).rejects.toThrow(/no longer active/);
      expect(manager.getPairing('own-slow')?.status).toBe('EXPIRED');
    } finally {
      vi.useRealTimers();
    }
  });
});
