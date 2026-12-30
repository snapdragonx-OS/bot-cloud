import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { DrizzleBotAuthStateRepository, OwnedBotRow } from '@bot-cloud/database';
import {
  OwnedBotService,
  OwnedBotSessionManager,
  type OwnedBotRecord,
  type OwnedBotRepository,
} from '@bot-cloud/server-core';

import { BaileysBotSessionAdapter, type TransportFactory } from '../transport/baileys-session.adapter.js';
import type { BaileysTransport } from '../transport/baileys.transport.js';
import { EncryptedBotAuthStore } from '../auth/bot-auth-store.js';
import { BotTransportRegistry } from '../transport/bot-transport-registry.js';
import { OwnedBotRuntimeService } from './owned-bot-runtime.service.js';

function makeFakeTransportFactory(
  sockets: Map<string, BaileysTransport>,
  onCreate?: (botId: string, callbacks: Parameters<TransportFactory>[1]) => void,
): TransportFactory {
  return (_auth, callbacks, botId) => {
    const transport: BaileysTransport = {
      botId,
      requestPairingCode: vi.fn().mockResolvedValue('ABCD-1234'),
      sendText: vi.fn().mockResolvedValue(undefined),
      sendButtons: vi.fn().mockResolvedValue(undefined),
      sendList: vi.fn().mockResolvedValue(undefined),
      sendImage: vi.fn().mockResolvedValue(undefined),
      sendDocument: vi.fn().mockResolvedValue(undefined),
      getGroupParticipants: vi.fn().mockResolvedValue([]),
      setGroupMessagingMode: vi.fn().mockResolvedValue(undefined),
      close: vi.fn(),
    };
    sockets.set(botId, transport);
    onCreate?.(botId, callbacks);
    return transport;
  };
}

describe('Phase 5 OWN BOT Runtime Integration', () => {
  function setup() {
    const records = new Map<string, OwnedBotRecord>();
    const authRows = new Map<
      string,
      {
        botId: string;
        encryptedCreds: string;
        encryptedKeys: string;
        keyVersion: number;
        createdAt: Date;
        updatedAt: Date;
      }
    >();
    const failStatus: { value?: OwnedBotRecord['status'] } = {};
    const listGate: {
      wait?: Promise<void>;
      started?: () => void;
    } = {};
    const repo: OwnedBotRepository & { listByStatus: (s: OwnedBotRow['status']) => Promise<readonly OwnedBotRow[]> } = {
      findByUserAccountId: async (uid) => [...records.values()].find((r) => r.userAccountId === uid),
      findActiveByPhoneNumber: async (phone) => [...records.values()].find((r) => r.phoneNumber === phone),
      insert: async (r) => {
        records.set(r.id, r);
      },
      deleteByBotId: async (botId) => {
        records.delete(botId);
        authRows.delete(botId);
      },
      update: async (r, expectedLifecycleVersion, expectedStatus) => {
        if (r.status === failStatus.value) throw new Error(`simulated ${r.status} persistence failure`);
        const current = records.get(r.id);
        if (current && (current.lifecycleVersion ?? 0) !== (expectedLifecycleVersion ?? 0)) {
          throw new Error('OWN BOT lifecycle conflict');
        }
        if (current && expectedStatus && current.status !== expectedStatus) {
          throw new Error('OWN BOT lifecycle status conflict');
        }
        records.set(r.id, r);
      },
      claimLifecycleVersion: async (botId) => {
        const current = records.get(botId);
        if (!current) throw new Error(`OWN BOT ${botId} not found`);
        const lifecycleVersion = (current.lifecycleVersion ?? 0) + 1;
        records.set(botId, { ...current, lifecycleVersion });
        return lifecycleVersion;
      },
      listByStatus: async (s) => {
        if (listGate.wait) {
          listGate.started?.();
          await listGate.wait;
        }
        return [...records.values()].filter((r) => r.status === s) as OwnedBotRow[];
      },
    };

    const authRepo = {
      findByBotId: async (botId: string) => authRows.get(botId),
      upsertEncrypted: async (r: {
        botId: string;
        encryptedCreds: string;
        encryptedKeys: string;
        keyVersion: number;
        createdAt: Date;
        updatedAt: Date;
      }) => {
        authRows.set(r.botId, r);
      },
      deleteByBotId: async (botId: string) => {
        authRows.delete(botId);
      },
    } as unknown as DrizzleBotAuthStateRepository;

    const authStore = new EncryptedBotAuthStore(authRepo, randomBytes(32), 'k1');
    const registry = new BotTransportRegistry();
    const sockets = new Map<string, BaileysTransport>();
    const pairingCodes: string[] = [];
    const revokedBots: string[] = [];
    const inboundSpy = vi.fn().mockResolvedValue(undefined);
    const socketCallbacks = new Map<string, Parameters<TransportFactory>[1]>();
    const generations = new Map<string, number>();
    let transportStartFailures = 0;
    const runtimeRef: { current?: OwnedBotRuntimeService } = {};
    const processReady = { value: true, boundaryMs: 0 };

    const baseTransportFactory = makeFakeTransportFactory(
      sockets,
      (botId, callbacks) => socketCallbacks.set(botId, callbacks),
    );
    const transportFactory: TransportFactory = (auth, callbacks, botId, generation) => {
      if (transportStartFailures > 0) {
        transportStartFailures -= 1;
        throw new Error('simulated transient transport startup failure');
      }
      return baseTransportFactory(auth, callbacks, botId, generation);
    };
    const adapter = new BaileysBotSessionAdapter(
      registry,
      authStore,
      {
        onSessionCreated: (botId, generation) => {
          generations.set(botId, generation);
          return runtimeRef.current?.handleSessionCreated(botId, generation);
        },
        onPairingCode: (_botId, _generation, code) => pairingCodes.push(code),
        onConnection: (botId, generation, state, identity, verifiedPhoneNumber) =>
          runtimeRef.current!.handleConnection(botId, generation, state, identity, verifiedPhoneNumber),
        onInboundMessage: async (message) => runtimeRef.current!.handleInboundMessage(message),
      },
      transportFactory,
    );

    const sessionManager = new OwnedBotSessionManager(adapter, {
      onExpired: (pairing) => runtimeRef.current!.handlePairingExpired(pairing),
    });
    let seq = 0;
    const ownedBotService = new OwnedBotService({ repository: repo, idGenerator: { generate: () => `own-${++seq}` } });
    const runtime = new OwnedBotRuntimeService(
      ownedBotService,
      repo,
      sessionManager,
      registry,
      authStore,
      inboundSpy,
      { onRevoked: (botId) => revokedBots.push(botId) },
      () => undefined,
      () => processReady.value,
      () => processReady.boundaryMs,
    );
    runtimeRef.current = runtime;

    return {
      records,
      authRows,
      authStore,
      registry,
      sockets,
      pairingCodes,
      revokedBots,
      inboundSpy,
      sessionManager,
      adapter,
      runtime,
      socketCallbacks,
      failStatus,
      generations,
      listGate,
      processReady,
      failNextTransportStarts: (count: number) => {
        transportStartFailures = count;
      },
    };
  }

  it('fails closed on corrupt persisted auth state without deleting the logical bot or encrypted row', async () => {
    const { runtime, records, authRows, sessionManager, generations } = setup();
    const pairing = await runtime.requestDualPairing({ userAccountId: 'u1', method: 'QR_CODE' });
    const identity = { provider: 'baileys' as const, kind: 'jid' as const, value: '628111111111@s.whatsapp.net' };
    await runtime.handleConnection(pairing.botId, generations.get(pairing.botId)!, 'open', identity);
    const now = new Date();
    authRows.set(pairing.botId, {
      botId: pairing.botId,
      encryptedCreds: 'corrupt-ciphertext',
      encryptedKeys: 'corrupt-ciphertext',
      keyVersion: 1,
      createdAt: now,
      updatedAt: now,
    });

    await runtime.handleConnection(pairing.botId, generations.get(pairing.botId)!, 'close');

    expect(records.get(pairing.botId)?.status).toBe('CONNECTED');
    expect(authRows.has(pairing.botId)).toBe(true);
    expect(sessionManager.getSession(pairing.botId)?.status).toBe('AUTH_FAILED');
  });

  it('permanently revokes the canonical bot, closes runtime state, and is idempotent', async () => {
    const { runtime, records, sockets, sessionManager, registry, revokedBots } = setup();
    const pairing = await runtime.requestDualPairing({ userAccountId: 'u1', method: 'QR_CODE' });
    const identity = { provider: 'baileys' as const, kind: 'jid' as const, value: '628111111111@s.whatsapp.net' };
    await runtime.handleConnection(pairing.botId, 1, 'open', identity);

    await runtime.revokeBot('u1', pairing.botId);

    expect(records.has(pairing.botId)).toBe(false);
    expect(sessionManager.getSession(pairing.botId)).toBeUndefined();
    expect(registry.get(pairing.botId)).toBeUndefined();
    expect(sockets.get(pairing.botId)?.close).toHaveBeenCalledTimes(1);
    expect(revokedBots).toEqual([pairing.botId]);

    await runtime.revokeBot('u1', pairing.botId);
    expect(revokedBots).toEqual([pairing.botId]);
  });

  it('does not report revocation complete when adapter disposal reports an error', async () => {
    const { runtime, records, adapter, sessionManager, registry, revokedBots } = setup();
    const pairing = await runtime.requestDualPairing({ userAccountId: 'u1', method: 'QR_CODE' });
    const identity = { provider: 'baileys' as const, kind: 'jid' as const, value: '628111111111@s.whatsapp.net' };
    await runtime.handleConnection(pairing.botId, 1, 'open', identity);

    const dispose = adapter.disposeSession.bind(adapter);
    adapter.disposeSession = vi
      .fn()
      .mockImplementationOnce(async (botId: string) => {
        await dispose(botId);
        throw new Error('simulated adapter disposal failure');
      })
      .mockImplementation(async (botId: string) => {
        await dispose(botId);
      });

    await expect(runtime.revokeBot('u1', pairing.botId)).rejects.toThrow('simulated adapter disposal failure');
    expect(records.has(pairing.botId)).toBe(true);
    expect(sessionManager.getSession(pairing.botId)?.status).toBe('CONNECTED');
    expect(registry.get(pairing.botId)).toBeUndefined();
    expect(revokedBots).toEqual([]);

    await expect(runtime.revokeBot('u1', pairing.botId)).resolves.toBeUndefined();
    expect(records.has(pairing.botId)).toBe(false);
    expect(sessionManager.getSession(pairing.botId)).toBeUndefined();
    expect(revokedBots).toEqual([pairing.botId]);
  });

  it('allows the same WhatsApp number after REVOKED with a new bot identity and fresh auth state', async () => {
    const { runtime, records, authRows, sessionManager } = setup();
    const phoneNumber = '+628111111111';
    const first = await runtime.requestDualPairing({ userAccountId: 'u1', phoneNumber, method: 'QR_CODE' });
    const identity = { provider: 'baileys' as const, kind: 'jid' as const, value: '628111111111@s.whatsapp.net' };
    await runtime.handleConnection(first.botId, 1, 'open', identity);

    const now = new Date();
    authRows.set(first.botId, {
      botId: first.botId,
      encryptedCreds: 'old-encrypted-creds',
      encryptedKeys: 'old-encrypted-keys',
      keyVersion: 1,
      createdAt: now,
      updatedAt: now,
    });

    await runtime.revokeBot('u1', first.botId);
    expect(authRows.has(first.botId)).toBe(false);
    expect(sessionManager.getSession(first.botId)).toBeUndefined();

    const second = await runtime.requestDualPairing({ userAccountId: 'u1', phoneNumber, method: 'QR_CODE' });
    expect(second.botId).not.toBe(first.botId);
    expect(records.get(second.botId)?.phoneNumber).toBe(phoneNumber);
    expect(records.has(first.botId)).toBe(false);
  });

  it('rejects cross-user revocation without stopping or deleting another USER bot', async () => {
    const { runtime, records, sockets } = setup();
    const first = await runtime.requestDualPairing({ userAccountId: 'u1', method: 'QR_CODE' });
    const second = await runtime.requestDualPairing({ userAccountId: 'u2', method: 'QR_CODE' });

    await expect(runtime.revokeBot('u2', first.botId)).rejects.toThrow(/Unauthorized/);
    expect(records.has(first.botId)).toBe(true);
    expect(sockets.get(first.botId)?.close).not.toHaveBeenCalled();
    expect(records.has(second.botId)).toBe(true);
  });

  it('supports dual pairing, ownership enforcement, inbound isolation, and clean shutdown', async () => {
    vi.useFakeTimers({ now: Date.now() });
    try {
      const { runtime, pairingCodes, sockets, inboundSpy, socketCallbacks, generations } = setup();

      const p1 = await runtime.requestDualPairing({
        userAccountId: 'u1',
        phoneNumber: '+628111111111',
        method: 'QR_CODE',
      });
      const p2 = await runtime.requestDualPairing({
        userAccountId: 'u2',
        phoneNumber: '+628222222222',
        method: 'PAIRING_CODE',
      });

      expect(p1.botId).toBe('own-1');
      expect(p2.botId).toBe('own-2');
      expect(pairingCodes).toEqual(['ABCD-1234']);

      // Cross-user cancel rejected
      await expect(runtime.cancelPairing('u2', 'own-1')).rejects.toThrow(/Unauthorized/);

      // A registered socket is not READY: silently drop before executing any inbound work.
      const generation = generations.get(p1.botId)!;
      const inbound = {
        botId: 'own-1',
        socketGeneration: generation,
        providerMessageId: 'msg-1',
        chatJid: '120363@g.us',
        isGroup: true,
        sender: { provider: 'baileys' as const, kind: 'jid' as const, value: '62899@s.whatsapp.net' },
        participantIdentity: { provider: 'baileys' as const, kind: 'jid' as const, value: '62899@s.whatsapp.net' },
        content: { conversation: 'hi' },
        providerTimestampMs: Date.now() + 60_000,
        receivedAt: new Date(),
      };
      await expect(runtime.handleInboundMessage(inbound)).resolves.toBeUndefined();
      expect(inboundSpy).not.toHaveBeenCalled();

      // After the active socket reaches OPEN/CONNECTED, inbound may proceed.
      await runtime.handleConnection(p1.botId, generation, 'open', {
        provider: 'baileys',
        kind: 'jid',
        value: '628111111111@s.whatsapp.net',
      });
      await vi.advanceTimersByTimeAsync(1_100);
      const freshProviderTimestampMs = Date.now();
      await socketCallbacks.get(p1.botId)!.onInboundMessage({
        ...inbound,
        providerTimestampMs: freshProviderTimestampMs,
        receivedAt: new Date(),
        socketGeneration: undefined,
      });

      expect(inboundSpy).toHaveBeenCalledTimes(1);
      await expect(
        runtime.handleInboundMessage({ ...inbound, providerTimestampMs: Date.now() - 60_000 }),
      ).resolves.toBeUndefined();
      await expect(
        runtime.handleInboundMessage({ ...inbound, providerTimestampMs: Date.now() + 60_000 }),
      ).resolves.toBeUndefined();
      await expect(
        runtime.handleInboundMessage({ ...inbound, providerTimestampMs: undefined }),
      ).resolves.toBeUndefined();
      expect(inboundSpy).toHaveBeenCalledTimes(1);
      expect(inboundSpy.mock.calls[0][0].botId).toBe('own-1');
      expect(inboundSpy.mock.calls[0][0].outboundSender).toBe(sockets.get('own-1'));

      // Events from a different socket generation are silently dropped even while the current one is READY.
      await expect(
        runtime.handleInboundMessage({ ...inbound, socketGeneration: generation + 1 }),
      ).resolves.toBeUndefined();
      expect(inboundSpy).toHaveBeenCalledTimes(1);

      // Rejects master-bot routing through OWN BOT runtime
      await expect(
        runtime.handleInboundMessage({
          botId: 'master-bot',
          providerMessageId: 'msg-2',
          chatJid: '62899@s.whatsapp.net',
          isGroup: false,
          sender: { provider: 'baileys', kind: 'jid', value: '62899@s.whatsapp.net' },
          content: { conversation: 'hi' },
          receivedAt: new Date(),
        }),
      ).rejects.toThrow(/cannot process master-bot/);

      await runtime.shutdown();
      expect(sockets.get('own-1')!.close).toHaveBeenCalledTimes(1);
      expect(sockets.get('own-2')!.close).toHaveBeenCalledTimes(1);
    } finally {
      vi.clearAllTimers();
      vi.useRealTimers();
    }
  });





  it('does not report OWN BOT revocation complete when transport close fails', async () => {
    const { runtime, records, registry, sessionManager, sockets, generations } = setup();
    const pairing = await runtime.requestDualPairing({ userAccountId: 'revoke-user', method: 'QR_CODE' });
    await runtime.handleConnection(
      pairing.botId,
      generations.get(pairing.botId)!,
      'open',
      {
        provider: 'baileys',
        kind: 'jid',
        value: '628111111111@s.whatsapp.net',
      },
    );
    const socket = sockets.get(pairing.botId);
    if (!socket) throw new Error('Expected active OWN BOT socket.');
    vi.mocked(socket.close)
      .mockImplementationOnce(() => {
        throw new Error('socket close failed');
      })
      .mockImplementation(() => undefined);

    await expect(runtime.revokeBot('revoke-user', pairing.botId)).rejects.toThrow('socket close failed');
    expect(records.has(pairing.botId)).toBe(true);
    expect(registry.get(pairing.botId)).toBe(socket);
    expect(sessionManager.getSession(pairing.botId)?.status).toBe('CONNECTED');

    await expect(runtime.revokeBot('revoke-user', pairing.botId)).resolves.toBeUndefined();
    expect(records.has(pairing.botId)).toBe(false);
    expect(registry.get(pairing.botId)).toBeUndefined();
    expect(sessionManager.getSession(pairing.botId)).toBeUndefined();
  });

  it('reports transient startup as reconnecting and auth failure as recovery required', async () => {
    const { runtime, records, sessionManager } = setup();
    const now = new Date();
    records.set('own-status', {
      id: 'own-status',
      userAccountId: 'status-user',
      phoneNumber: '+628111111113',
      status: 'CONNECTED',
      createdAt: now,
      updatedAt: now,
    });

    try {
      await runtime.restoreConnectedSessions();
      expect((await runtime.getBotStatus('status-user', 'own-status')).sessionStatus).toBe('RECONNECTING');

      await sessionManager.handleAuthFailure('own-status');
      expect((await runtime.getBotStatus('status-user', 'own-status')).sessionStatus).toBe('RECOVERY_REQUIRED');
    } finally {
      await runtime.shutdown();
    }
  });

  it('treats recovery requests for an already connected session as an idempotent no-op', async () => {
    const { runtime, sessionManager, sockets, generations } = setup();
    const pairing = await runtime.requestDualPairing({ userAccountId: 'active-user', method: 'QR_CODE' });
    await runtime.handleConnection(
      pairing.botId,
      generations.get(pairing.botId)!,
      'open',
      {
        provider: 'baileys',
        kind: 'jid',
        value: '628111111111@s.whatsapp.net',
      },
    );

    await expect(runtime.recoverBot('active-user', pairing.botId)).resolves.toBeUndefined();

    expect(sessionManager.getSession(pairing.botId)?.status).toBe('CONNECTED');
    expect(sockets.size).toBe(1);
  });

  it('recovers a QR-linked OWN BOT when Baileys registered is false but creds.me exists', async () => {
    const { runtime, authStore, sessionManager, records, generations } = setup();
    const pairing = await runtime.requestDualPairing({ userAccountId: 'qr-user', method: 'QR_CODE' });
    const identity = {
      provider: 'baileys' as const,
      kind: 'jid' as const,
      value: '628111111111@s.whatsapp.net',
    };
    await runtime.handleConnection(pairing.botId, generations.get(pairing.botId)!, 'open', identity);
    await authStore.save(pairing.botId, {
      credsJson: JSON.stringify({ registered: false, me: { id: identity.value, name: 'QR linked device' } }),
      keysJson: '{}',
    });
    await sessionManager.handleAuthFailure(pairing.botId);

    await runtime.recoverBot('qr-user', pairing.botId);

    expect(records.get(pairing.botId)?.status).toBe('CONNECTED');
    expect(sessionManager.getSession(pairing.botId)?.status).toBe('STARTING');
  });

  it('keeps a connected bot lifecycle alive and schedules another reconnect burst after retry exhaustion', async () => {
    vi.useFakeTimers();
    const context = setup();
    try {
      const { runtime, sessionManager, records, failNextTransportStarts } = context;
      const pairing = await runtime.requestDualPairing({ userAccountId: 'ua', method: 'QR_CODE' });
      const identity = {
        provider: 'baileys' as const,
        kind: 'jid' as const,
        value: '628111111112@s.whatsapp.net',
      };
      await runtime.handleConnection(pairing.botId, context.generations.get(pairing.botId)!, 'open', identity);

      failNextTransportStarts(3);
      expect(await runtime.handleDisconnect(pairing.botId)).toBe('MAX_RETRIES_EXCEEDED');

      // Retry-burst exhaustion is transient: it must not turn the session into
      // AUTH_FAILED or delete the persistent CONNECTED bot record.
      expect(records.get(pairing.botId)?.status).toBe('CONNECTED');
      expect(sessionManager.getSession(pairing.botId)?.status).toBe('DISCONNECTED');

      await vi.advanceTimersByTimeAsync(30_000);
      expect(sessionManager.getSession(pairing.botId)?.status).toBe('STARTING');
      expect(records.get(pairing.botId)?.status).toBe('CONNECTED');
    } finally {
      await context.runtime.shutdown();
      vi.clearAllTimers();
      vi.useRealTimers();
    }
  });

  it('abandons provisional pairing records on startup and allows a fresh bot identity', async () => {
    const { runtime, records, sessionManager } = setup();
    const pending = await runtime.requestDualPairing({ userAccountId: 'u1', method: 'QR_CODE' });

    const result = await runtime.restoreConnectedSessions();

    expect(result.abandoned).toEqual([pending.botId]);
    expect(records.has(pending.botId)).toBe(false);
    expect(sessionManager.getSession(pending.botId)).toBeUndefined();

    const fresh = await runtime.requestDualPairing({ userAccountId: 'u1', method: 'QR_CODE' });
    expect(fresh.botId).not.toBe(pending.botId);
  });

  it('can cancel a stale PAIRING record when its in-memory pairing state was lost on restart', async () => {
    const { runtime, records, sessionManager } = setup();
    const now = new Date();
    records.set('orphan-pairing', {
      id: 'orphan-pairing',
      userAccountId: 'u1',
      status: 'PAIRING',
      createdAt: now,
      updatedAt: now,
    });

    await runtime.cancelPairing('u1', 'orphan-pairing');

    expect(records.has('orphan-pairing')).toBe(false);
    expect(sessionManager.getSession('orphan-pairing')).toBeUndefined();
  });

  it('preserves logical lifecycle on socket loss and auth failure', async () => {
    const { runtime, records, socketCallbacks, sessionManager, generations } = setup();
    const pairing = await runtime.requestDualPairing({ userAccountId: 'u1', method: 'QR_CODE' });
    const identity = { provider: 'baileys' as const, kind: 'jid' as const, value: '628111111111@s.whatsapp.net' };

    await runtime.handleConnection(pairing.botId, generations.get(pairing.botId)!, 'open', identity);
    expect(records.get(pairing.botId)?.status).toBe('CONNECTED');
    expect(sessionManager.getSession(pairing.botId)?.status).toBe('CONNECTED');

    await socketCallbacks.get(pairing.botId)!.onConnection?.('close');
    expect(records.get(pairing.botId)?.status).toBe('CONNECTED');
    expect(sessionManager.getSession(pairing.botId)?.status).toBe('STARTING');
    const reconnectGeneration = generations.get(pairing.botId)!;
    await socketCallbacks.get(pairing.botId)!.onConnection?.('auth_failed');
    expect(records.get(pairing.botId)?.status).toBe('CONNECTED');
    expect(sessionManager.getSession(pairing.botId)?.status).toBe('AUTH_FAILED');
    expect(generations.get(pairing.botId)).toBe(reconnectGeneration);
  });

  it('deletes cancelled pairing attempts and reconnects the same logical bot after transport loss', async () => {
    const { runtime, records, socketCallbacks, sessionManager, generations } = setup();
    const pairing = await runtime.requestDualPairing({ userAccountId: 'u1', method: 'QR_CODE' });
    const identity = { provider: 'baileys' as const, kind: 'jid' as const, value: '628111111111@s.whatsapp.net' };

    await runtime.cancelPairing('u1', pairing.botId);
    expect(records.has(pairing.botId)).toBe(false);

    const retry = await runtime.requestDualPairing({ userAccountId: 'u1', method: 'QR_CODE' });
    expect(retry.botId).not.toBe(pairing.botId);
    await runtime.handleConnection(retry.botId, generations.get(retry.botId)!, 'open', identity);
    await runtime.handleConnection(retry.botId, generations.get(retry.botId)!, 'close');
    expect(records.get(retry.botId)?.status).toBe('CONNECTED');
    expect(sessionManager.getSession(retry.botId)?.status).toBe('STARTING');

    const newCallbacks = socketCallbacks.get(retry.botId)!;
    await newCallbacks.onConnection?.('open', identity);
    expect(records.get(retry.botId)?.status).toBe('CONNECTED');
    expect(sessionManager.getSession(retry.botId)?.status).toBe('CONNECTED');
  });

  it('persists pairing expiry and does not let an old timer expire a new pairing', async () => {
    vi.useFakeTimers();
    try {
      const { runtime, records } = setup();
      const first = await runtime.requestDualPairing({ userAccountId: 'u1', method: 'QR_CODE' });
      await vi.advanceTimersByTimeAsync(120_001);
      expect(records.has(first.botId)).toBe(false);

      const second = await runtime.requestDualPairing({ userAccountId: 'u1', method: 'QR_CODE' });
      await vi.advanceTimersByTimeAsync(119_999);
      expect(records.get(second.botId)?.status).toBe('PAIRING');
    } finally {
      vi.useRealTimers();
    }
  });

  it('fails safely when persistence fails during open or close', async () => {
    const { runtime, records, sessionManager, failStatus, generations } = setup();
    const pairing = await runtime.requestDualPairing({ userAccountId: 'u1', method: 'QR_CODE' });
    const identity = { provider: 'baileys' as const, kind: 'jid' as const, value: '628111111111@s.whatsapp.net' };

    failStatus.value = 'CONNECTED';
    await expect(
      runtime.handleConnection(pairing.botId, generations.get(pairing.botId)!, 'open', identity),
    ).rejects.toThrow(/could not be persisted/);
    expect(records.has(pairing.botId)).toBe(false);
    expect(sessionManager.getSession(pairing.botId)).toBeUndefined();
    await expect(
      runtime.handleInboundMessage({
        botId: pairing.botId,
        socketGeneration: generations.get(pairing.botId)!,
        providerMessageId: 'msg-after-failed-open',
        chatJid: '62899@s.whatsapp.net',
        isGroup: false,
        sender: { provider: 'baileys', kind: 'jid', value: '62899@s.whatsapp.net' },
        content: { conversation: 'must not run' },
        receivedAt: new Date(),
      }),
    ).resolves.toBeUndefined();

    const second = setup();
    const connectedPairing = await second.runtime.requestDualPairing({ userAccountId: 'u2', method: 'QR_CODE' });
    await second.runtime.handleConnection(
      connectedPairing.botId,
      second.generations.get(connectedPairing.botId)!,
      'open',
      identity,
    );
    await second.runtime.handleConnection(
      connectedPairing.botId,
      second.generations.get(connectedPairing.botId)!,
      'close',
    );
    expect(second.records.get(connectedPairing.botId)?.status).toBe('CONNECTED');
    expect(second.sessionManager.getSession(connectedPairing.botId)?.status).toBe('STARTING');
  });

  it('serializes open and close per bot while allowing independent bot lifecycles', async () => {
    const { runtime, records, generations } = setup();
    const first = await runtime.requestDualPairing({ userAccountId: 'u1', method: 'QR_CODE' });
    const second = await runtime.requestDualPairing({ userAccountId: 'u2', method: 'QR_CODE' });
    const identity = { provider: 'baileys' as const, kind: 'jid' as const, value: '628111111111@s.whatsapp.net' };

    const results = await Promise.allSettled([
      runtime.handleConnection(first.botId, generations.get(first.botId)!, 'open', identity),
      runtime.handleConnection(first.botId, generations.get(first.botId)!, 'close'),
      runtime.handleConnection(second.botId, generations.get(second.botId)!, 'open', {
        ...identity,
        value: '628222222222@s.whatsapp.net',
      }),
      runtime.handleConnection(second.botId, generations.get(second.botId)!, 'close'),
    ]);
    expect(results.every((result) => result.status === 'fulfilled')).toBe(true);
    expect(records.get(first.botId)?.status).toBe('CONNECTED');
    expect(records.get(second.botId)?.status).toBe('CONNECTED');
  });

  it('ignores lifecycle events from an older socket generation', async () => {
    const { runtime, records, sessionManager, socketCallbacks, generations } = setup();
    const pairing = await runtime.requestDualPairing({ userAccountId: 'u1', method: 'QR_CODE' });
    const identity = { provider: 'baileys' as const, kind: 'jid' as const, value: '628111111111@s.whatsapp.net' };
    const oldCallbacks = socketCallbacks.get(pairing.botId)!;
    const oldGeneration = generations.get(pairing.botId)!;

    await runtime.handleConnection(pairing.botId, oldGeneration, 'open', identity);
    await runtime.handleConnection(pairing.botId, oldGeneration, 'close');
    await runtime.handleDisconnect(pairing.botId);
    const newGeneration = generations.get(pairing.botId)!;
    expect(newGeneration).toBeGreaterThan(oldGeneration);

    await oldCallbacks.onConnection?.('auth_failed');
    await oldCallbacks.onConnection?.('close');
    expect(sessionManager.getSession(pairing.botId)?.status).toBe('STARTING');
    expect(records.get(pairing.botId)?.status).toBe('CONNECTED');

    const newCallbacks = socketCallbacks.get(pairing.botId)!;
    await newCallbacks.onConnection?.('open', identity);
    expect(sessionManager.getSession(pairing.botId)?.status).toBe('CONNECTED');
    expect(records.get(pairing.botId)?.status).toBe('CONNECTED');
  });

  it('ignores stale events already queued and events that become stale during an async handler', async () => {
    const { runtime, records, registry, sockets, sessionManager, generations, listGate } = setup();
    const pairing = await runtime.requestDualPairing({ userAccountId: 'u1', method: 'QR_CODE' });
    const identity = { provider: 'baileys' as const, kind: 'jid' as const, value: '628111111111@s.whatsapp.net' };
    const oldGeneration = generations.get(pairing.botId)!;
    const oldSocket = sockets.get(pairing.botId)!;

    let releaseList!: () => void;
    const listBlocked = new Promise<void>((resolve) => {
      releaseList = resolve;
    });
    let releaseListStarted!: () => void;
    const listStarted = new Promise<void>((resolve) => {
      releaseListStarted = resolve;
    });
    listGate.wait = listBlocked;
    listGate.started = releaseListStarted;

    // A valid generation-1 handler is held at an async boundary before it can mutate state.
    const staleConnecting = runtime.handleConnection(pairing.botId, oldGeneration, 'connecting');
    await listStarted;

    // All three stale lifecycle events are queued behind the held generation-1 handler.
    const staleOpen = runtime.handleConnection(pairing.botId, oldGeneration, 'open', identity);
    const staleClose = runtime.handleConnection(pairing.botId, oldGeneration, 'close');
    const staleAuthFailure = runtime.handleConnection(pairing.botId, oldGeneration, 'auth_failed');

    // Reconnect creates generation 2 and replaces the registry transport.
    await sessionManager.reconnectSession(pairing.botId);
    const newGeneration = generations.get(pairing.botId)!;
    const newSocket = sockets.get(pairing.botId)!;
    expect(newGeneration).toBeGreaterThan(oldGeneration);
    expect(registry.get(pairing.botId)).toBe(newSocket);

    releaseList();
    await Promise.all([staleConnecting, staleOpen, staleClose, staleAuthFailure]);

    expect(records.get(pairing.botId)?.status).toBe('PAIRING');
    expect(sessionManager.getSession(pairing.botId)?.status).toBe('STARTING');
    expect(registry.get(pairing.botId)).toBe(newSocket);
    expect(oldSocket.close).toHaveBeenCalledTimes(1);
  });

  it('rechecks generation after an async boundary before open side effects', async () => {
    const { runtime, records, registry, sockets, sessionManager, generations, listGate } = setup();
    const pairing = await runtime.requestDualPairing({ userAccountId: 'u1', method: 'QR_CODE' });
    const identity = { provider: 'baileys' as const, kind: 'jid' as const, value: '628111111111@s.whatsapp.net' };
    const oldGeneration = generations.get(pairing.botId)!;

    let releaseList!: () => void;
    const listBlocked = new Promise<void>((resolve) => {
      releaseList = resolve;
    });
    let releaseListStarted!: () => void;
    const listStarted = new Promise<void>((resolve) => {
      releaseListStarted = resolve;
    });
    listGate.wait = listBlocked;
    listGate.started = releaseListStarted;

    const staleOpen = runtime.handleConnection(pairing.botId, oldGeneration, 'open', identity);
    await listStarted;
    await sessionManager.reconnectSession(pairing.botId);
    const newSocket = sockets.get(pairing.botId)!;

    releaseList();
    await staleOpen;

    expect(records.get(pairing.botId)?.status).toBe('PAIRING');
    expect(sessionManager.getSession(pairing.botId)?.status).toBe('STARTING');
    expect(registry.get(pairing.botId)).toBe(newSocket);
  });

  it('rejects expired, cancelled, and identity-less open events fail-closed', async () => {
    const expiredSetup = setup();
    vi.useFakeTimers();
    try {
      const expired = await expiredSetup.runtime.requestDualPairing({ userAccountId: 'u1', method: 'QR_CODE' });
      await vi.advanceTimersByTimeAsync(120_001);
      await expect(
        expiredSetup.runtime.handleConnection(expired.botId, expiredSetup.generations.get(expired.botId)!, 'open', {
          provider: 'baileys',
          kind: 'jid',
          value: '628111111111@s.whatsapp.net',
        }),
      ).resolves.toBeUndefined();
      expect(expiredSetup.records.has(expired.botId)).toBe(false);
    } finally {
      vi.useRealTimers();
    }

    const cancelledSetup = setup();
    const cancelled = await cancelledSetup.runtime.requestDualPairing({ userAccountId: 'u2', method: 'QR_CODE' });
    await cancelledSetup.runtime.cancelPairing('u2', cancelled.botId);
    await expect(
      cancelledSetup.runtime.handleConnection(
        cancelled.botId,
        cancelledSetup.generations.get(cancelled.botId)!,
        'open',
        {
          provider: 'baileys',
          kind: 'jid',
          value: '628222222222@s.whatsapp.net',
        },
      ),
    ).resolves.toBeUndefined();
    expect(cancelledSetup.records.has(cancelled.botId)).toBe(false);

    const identitylessSetup = setup();
    const identityless = await identitylessSetup.runtime.requestDualPairing({ userAccountId: 'u3', method: 'QR_CODE' });
    await expect(
      identitylessSetup.runtime.handleConnection(
        identityless.botId,
        identitylessSetup.generations.get(identityless.botId)!,
        'open',
      ),
    ).rejects.toThrow(/without provider identity/);
    expect(identitylessSetup.records.has(identityless.botId)).toBe(false);
  });
  it('silently drops inbound before any OWN BOT execution when the API process is not READY', async () => {
    const { runtime, processReady, inboundSpy } = setup();
    processReady.value = false;

    await expect(
      runtime.handleInboundMessage({
        botId: 'own-1',
        socketGeneration: 1,
        providerMessageId: 'not-ready',
        chatJid: '62899@s.whatsapp.net',
        isGroup: false,
        sender: { provider: 'baileys', kind: 'jid', value: '62899@s.whatsapp.net' },
        content: { conversation: 'must not run' },
        providerTimestampMs: Date.now() + 60_000,
        receivedAt: new Date(),
      }),
    ).resolves.toBeUndefined();
    expect(inboundSpy).not.toHaveBeenCalled();
  });

  it('uses Baileys verified phoneNumber when the canonical provider identity is a LID', async () => {
    const { runtime, records, socketCallbacks, generations } = setup();
    const pairing = await runtime.requestDualPairing({
      userAccountId: 'lid-user',
      phoneNumber: '+628123456789',
      method: 'QR_CODE',
    });
    const generation = generations.get(pairing.botId)!;
    const lidIdentity = { provider: 'baileys' as const, kind: 'lid' as const, value: '123456789@lid' };

    await socketCallbacks.get(pairing.botId)!.onConnection?.('open', lidIdentity, '+628123456789');

    expect(records.get(pairing.botId)?.status).toBe('CONNECTED');
    expect(records.get(pairing.botId)?.providerIdentity).toEqual(lidIdentity);
    expect(records.get(pairing.botId)?.phoneNumber).toBe('+628123456789');
    expect(generation).toBe(1);
  });

  it('fails closed when a LID connection has no separately verified phone number', async () => {
    const { runtime, records, generations } = setup();
    const pairing = await runtime.requestDualPairing({ userAccountId: 'lid-user', method: 'QR_CODE' });
    const lidIdentity = { provider: 'baileys' as const, kind: 'lid' as const, value: '123456789@lid' };

    await expect(
      runtime.handleConnection(pairing.botId, generations.get(pairing.botId)!, 'open', lidIdentity),
    ).rejects.toThrow(/verified E.164 phone number/);

    expect(records.has(pairing.botId)).toBe(false);
  });

});
