import { randomBytes, randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  createDatabaseClient,
  botAuthStates,
  botIdentities,
  groupConfigs,
  outboundDeliveryReceipts,
  ownedBotConnection,
  pendingOwnBotInteractions,
  privateBotSessions,
  userIdentities,
  DrizzleAiSearchQuotaRepository,
  DrizzleAiUsageMetadataRepository,
  DrizzleBotAuthStateRepository,
  DrizzleGroupConfigRepository,
  DrizzleOwnedBotRepository,
  DrizzleOutboundDeliveryReceiptRepository,
  DrizzlePendingOwnBotInteractionRepository,
  DrizzlePrivateBotSessionRepository,
  DrizzleUserAccountRepository,
  userAccounts,
  type DatabaseHandle,
} from './index.js';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)('Phase 1 Real PostgreSQL Integration', () => {
  let handle: DatabaseHandle;

  beforeAll(async () => {
    handle = createDatabaseClient(TEST_DATABASE_URL!, { max: 4 });
  });

  afterAll(async () => {
    await handle?.close();
  });

  it('persists user accounts, JID/LID identities, and enforces identity uniqueness across accounts', async () => {
    const repo = new DrizzleUserAccountRepository(handle.db);
    const u1 = `u-${randomUUID()}`;
    const u2 = `u-${randomUUID()}`;
    const jidValue = `${randomUUID()}@s.whatsapp.net`;

    await repo.createWithIdentity({
      id: u1,
      identityId: `id-${randomUUID()}`,
      identity: { provider: 'baileys', kind: 'jid', value: jidValue },
      locale: 'id',
    });

    const found = await repo.findByIdentity({ provider: 'baileys', kind: 'jid', value: jidValue });
    expect(found?.id).toBe(u1);
    expect(found?.locale).toBe('id');

    await expect(
      repo.createWithIdentity({
        id: u2,
        identityId: `id-${randomUUID()}`,
        identity: { provider: 'baileys', kind: 'jid', value: jidValue },
      }),
    ).rejects.toThrow();

    await handle.db.delete(userAccounts).where(eq(userAccounts.id, u1));
  });

  it('permanently cascades USER account deletion through identities and all OWN BOT data', async () => {
    const userAccountId = `u-delete-${randomUUID()}`;
    const botId = `own-delete-${randomUUID()}`;
    const now = new Date();

    await handle.db.insert(userAccounts).values({
      id: userAccountId,
      role: 'USER',
      locale: 'en',
      enrolledAt: now,
      createdAt: now,
      updatedAt: now,
    });
    await handle.db.insert(userIdentities).values({
      id: `identity-delete-${randomUUID()}`,
      userAccountId,
      provider: 'baileys',
      kind: 'jid',
      value: `${randomUUID()}@s.whatsapp.net`,
      createdAt: now,
    });
    await handle.db.insert(botIdentities).values({
      id: botId,
      kind: 'OWN',
      ownerUserAccountId: userAccountId,
      createdAt: now,
    });
    await handle.db.insert(ownedBotConnection).values({
      id: botId,
      userAccountId,
      phoneNumber: '+628111111111',
      status: 'CONNECTED',
      lifecycleVersion: 0,
      createdAt: now,
      updatedAt: now,
    });
    await handle.db.insert(botAuthStates).values({
      botId,
      encryptedCreds: 'encrypted-creds-placeholder',
      encryptedKeys: 'encrypted-keys-placeholder',
      keyVersion: 1,
      createdAt: now,
      updatedAt: now,
    });
    await handle.db.insert(groupConfigs).values({
      id: `group-config-${randomUUID()}`,
      botId,
      groupJid: `120363${randomUUID().replace(/-/g, '')}@g.us`,
      enabled: true,
      settings: {},
      createdAt: now,
      updatedAt: now,
    });
    await handle.db.insert(privateBotSessions).values({
      botId: 'master-bot',
      userAccountId,
      selectedTool: 'compressor',
      createdAt: now,
      updatedAt: now,
    });
    await handle.db.insert(pendingOwnBotInteractions).values({
      botId: 'master-bot',
      userAccountId,
      action: 'REVOKE_CONFIRM',
      targetBotId: botId,
      createdAt: now,
      updatedAt: now,
    });
    const receiptId = randomUUID();
    await new DrizzleOutboundDeliveryReceiptRepository(handle.db).createUnknownAttempt({
      id: receiptId,
      botId: 'master-bot',
      userAccountId,
      messageType: 'TEXT',
      now,
    });

    const userAccountsRepository = new DrizzleUserAccountRepository(handle.db);
    await userAccountsRepository.deleteById(userAccountId);

    expect(await handle.db.select().from(userAccounts).where(eq(userAccounts.id, userAccountId))).toHaveLength(0);
    expect(
      await handle.db.select().from(userIdentities).where(eq(userIdentities.userAccountId, userAccountId)),
    ).toHaveLength(0);
    expect(await handle.db.select().from(botIdentities).where(eq(botIdentities.id, botId))).toHaveLength(0);
    expect(await handle.db.select().from(ownedBotConnection).where(eq(ownedBotConnection.id, botId))).toHaveLength(0);
    expect(await handle.db.select().from(botAuthStates).where(eq(botAuthStates.botId, botId))).toHaveLength(0);
    expect(await handle.db.select().from(groupConfigs).where(eq(groupConfigs.botId, botId))).toHaveLength(0);
    expect(
      await handle.db.select().from(privateBotSessions).where(eq(privateBotSessions.userAccountId, userAccountId)),
    ).toHaveLength(0);
    expect(
      await handle.db
        .select()
        .from(pendingOwnBotInteractions)
        .where(eq(pendingOwnBotInteractions.userAccountId, userAccountId)),
    ).toHaveLength(0);
    expect(
      await handle.db.select().from(outboundDeliveryReceipts).where(eq(outboundDeliveryReceipts.id, receiptId)),
    ).toHaveLength(0);
  });

  it('persists only active BOT PRIVATE tool metadata and restores it by bot and USER account', async () => {
    const userAccountId = `u-session-${randomUUID()}`;
    const now = new Date();
    await handle.db.insert(userAccounts).values({
      id: userAccountId,
      role: 'USER',
      locale: 'en',
      enrolledAt: now,
      createdAt: now,
      updatedAt: now,
    });
    const repository = new DrizzlePrivateBotSessionRepository(handle.db);
    await repository.upsertActive({ botId: 'master-bot', userAccountId, selectedTool: 'collage', now });
    await repository.upsertActive({
      botId: 'master-bot',
      userAccountId,
      selectedTool: 'compressor',
      now: new Date(now.getTime() + 1),
    });

    expect(await repository.findActive('master-bot', userAccountId)).toMatchObject({
      botId: 'master-bot',
      userAccountId,
      selectedTool: 'compressor',
    });
    expect(await repository.findActive('other-bot', userAccountId)).toBeUndefined();

    await repository.deleteActive('master-bot', userAccountId);
    expect(await repository.findActive('master-bot', userAccountId)).toBeUndefined();
    await handle.db.delete(userAccounts).where(eq(userAccounts.id, userAccountId));
  });

  it('persists pending OWN BOT confirmation metadata and scopes it to the account and sender bot', async () => {
    const userAccountId = `u-pending-${randomUUID()}`;
    const now = new Date();
    await handle.db.insert(userAccounts).values({
      id: userAccountId,
      role: 'USER',
      locale: 'en',
      enrolledAt: now,
      createdAt: now,
      updatedAt: now,
    });
    const targetBotId = `own-pending-${randomUUID()}`;
    await handle.db.insert(botIdentities).values({
      id: targetBotId,
      kind: 'OWN',
      ownerUserAccountId: userAccountId,
      createdAt: now,
    });
    await handle.db.insert(ownedBotConnection).values({
      id: targetBotId,
      userAccountId,
      phoneNumber: null,
      status: 'PAIRING',
      lifecycleVersion: 0,
      createdAt: now,
      updatedAt: now,
    });
    const repository = new DrizzlePendingOwnBotInteractionRepository(handle.db);
    await repository.upsertPending({
      botId: 'master-bot',
      userAccountId,
      action: 'REVOKE_CONFIRM',
      targetBotId,
      now,
    });

    expect(await repository.findPending('master-bot', userAccountId)).toMatchObject({
      botId: 'master-bot',
      userAccountId,
      action: 'REVOKE_CONFIRM',
      targetBotId,
    });
    expect(await repository.findPending('other-bot', userAccountId)).toBeUndefined();

    await repository.deletePending('master-bot', userAccountId);
    expect(await repository.findPending('master-bot', userAccountId)).toBeUndefined();
    await handle.db.delete(botIdentities).where(eq(botIdentities.id, targetBotId));
    await handle.db.delete(userAccounts).where(eq(userAccounts.id, userAccountId));
  });

  it('records metadata-only outbound attempts and applies monotonic provider receipt states', async () => {
    const repository = new DrizzleOutboundDeliveryReceiptRepository(handle.db);
    const id = randomUUID();
    await repository.createUnknownAttempt({
      id,
      botId: 'master-bot',
      messageType: 'TEXT',
    });
    await repository.attachProviderMessageId(id, 'provider-message-1');

    let record = (await repository.findRecent(500)).find((item) => item.id === id);
    expect(record?.status).toBe('UNKNOWN');
    expect(record?.providerMessageId).toBe('provider-message-1');

    await repository.recordProviderStatus({
      botId: 'master-bot',
      providerMessageId: 'provider-message-1',
      status: 'DELIVERED',
    });
    record = (await repository.findRecent(500)).find((item) => item.id === id);
    expect(record).toBeUndefined();

    // Late or out-of-order provider updates must not recreate a deleted success receipt.
    await repository.recordProviderStatus({
      botId: 'master-bot',
      providerMessageId: 'provider-message-1',
      status: 'SERVER_ACK',
    });
    await repository.recordProviderStatus({
      botId: 'master-bot',
      providerMessageId: 'provider-message-1',
      status: 'FAILED',
      failureCode: '500',
    });
    record = (await repository.findRecent(500)).find((item) => item.id === id);
    expect(record).toBeUndefined();

    const outcomeAnchorId = randomUUID();
    const firstOutcomeAt = new Date(Date.now() - 8 * 24 * 60 * 60 * 1_000);
    await repository.createUnknownAttempt({
      id: outcomeAnchorId,
      botId: 'master-bot',
      messageType: 'TEXT',
    });
    await repository.attachProviderMessageId(outcomeAnchorId, 'provider-message-outcome-anchor');
    await repository.recordProviderStatus({
      botId: 'master-bot',
      providerMessageId: 'provider-message-outcome-anchor',
      status: 'SERVER_ACK',
      now: firstOutcomeAt,
    });
    await repository.recordAttemptFailure({
      id: outcomeAnchorId,
      failureReason: 'late local failure after server acknowledgement',
      now: new Date(),
    });
    const outcomeAnchor = (await repository.findRecent(500)).find((item) => item.id === outcomeAnchorId);
    expect(outcomeAnchor?.status).toBe('SERVER_ACK');
    expect(outcomeAnchor?.outcomeAt?.getTime()).toBe(firstOutcomeAt.getTime());

    const serverAckId = randomUUID();
    await repository.createUnknownAttempt({
      id: serverAckId,
      botId: 'master-bot',
      messageType: 'TEXT',
    });
    await repository.attachProviderMessageId(serverAckId, 'provider-message-server-ack');
    await repository.recordProviderStatus({
      botId: 'master-bot',
      providerMessageId: 'provider-message-server-ack',
      status: 'SERVER_ACK',
    });
    await repository.recordAttemptFailure({
      id: serverAckId,
      failureReason: 'SocketClosedError',
    });
    const serverAckRecord = (await repository.findRecent(500)).find((item) => item.id === serverAckId);
    expect(serverAckRecord?.status).toBe('SERVER_ACK');

    await handle.db.delete(outboundDeliveryReceipts).where(eq(outboundDeliveryReceipts.id, id));
    await handle.db.delete(outboundDeliveryReceipts).where(eq(outboundDeliveryReceipts.id, serverAckId));
    await handle.db.delete(outboundDeliveryReceipts).where(eq(outboundDeliveryReceipts.id, outcomeAnchorId));
    expect((await repository.findRecent(500)).some((item) => item.id === id)).toBe(false);
  });

  it('enforces canonical bot kind, one OWN BOT per USER, and bot-scoped foreign keys', async () => {
    const ownerId = `u-canonical-${randomUUID()}`;
    const now = new Date();
    await handle.db
      .insert(userAccounts)
      .values({ id: ownerId, role: 'USER', locale: 'en', enrolledAt: null, createdAt: now, updatedAt: now });

    await handle.db.insert(botIdentities).values({
      id: `own-canonical-${randomUUID()}`,
      kind: 'OWN',
      ownerUserAccountId: ownerId,
      createdAt: now,
    });
    const ownBot = (
      await handle.db.select().from(botIdentities).where(eq(botIdentities.ownerUserAccountId, ownerId))
    )[0]!;

    await expect(
      handle.db.insert(botIdentities).values({
        id: `own-duplicate-${randomUUID()}`,
        kind: 'OWN',
        ownerUserAccountId: ownerId,
        createdAt: now,
      }),
    ).rejects.toThrow();

    await expect(
      handle.db.insert(botIdentities).values({
        id: `master-invalid-${randomUUID()}`,
        kind: 'MASTER',
        ownerUserAccountId: ownerId,
        createdAt: now,
      }),
    ).rejects.toThrow();

    await expect(
      handle.db.insert(botIdentities).values({
        id: `own-null-owner-${randomUUID()}`,
        kind: 'OWN',
        ownerUserAccountId: null,
        createdAt: now,
      }),
    ).rejects.toThrow();
    await expect(
      handle.db.insert(botIdentities).values({
        id: `master-duplicate-${randomUUID()}`,
        kind: 'MASTER',
        ownerUserAccountId: null,
        createdAt: now,
      }),
    ).rejects.toThrow();

    const otherOwnerId = `u-other-${randomUUID()}`;
    await handle.db
      .insert(userAccounts)
      .values({ id: otherOwnerId, role: 'USER', locale: 'en', enrolledAt: null, createdAt: now, updatedAt: now });
    await expect(
      handle.pool.query(
        'INSERT INTO owned_bot_connections (id, user_account_id, status, created_at, updated_at) ' +
          'VALUES ($1, $2, $3, $4, $4)',
        [ownBot.id, otherOwnerId, 'PAIRING', now],
      ),
    ).rejects.toThrow();

    const authRepo = new DrizzleBotAuthStateRepository(handle.db);
    const groupRepo = new DrizzleGroupConfigRepository(handle.db);
    await expect(
      authRepo.upsertEncrypted({
        botId: `missing-${randomUUID()}`,
        encryptedCreds: 'cipher',
        encryptedKeys: 'cipher',
        keyVersion: 1,
        createdAt: now,
        updatedAt: now,
      }),
    ).rejects.toThrow();
    await expect(
      groupRepo.upsert({
        id: `gc-missing-${randomUUID()}`,
        botId: `missing-${randomUUID()}`,
        groupJid: `${randomUUID()}@g.us`,
        enabled: true,
        settings: {},
        createdAt: now,
        updatedAt: now,
      }),
    ).rejects.toThrow();

    await handle.db.delete(botIdentities).where(eq(botIdentities.id, ownBot.id));
    await handle.db.delete(userAccounts).where(eq(userAccounts.id, ownerId));
    await handle.db.delete(userAccounts).where(eq(userAccounts.id, otherOwnerId));
  });

  it('enforces WP-01 bot-scoped references, target ownership, cascades, and MASTER protection', async () => {
    const ownerId = `u-wp01-owner-${randomUUID()}`;
    const otherOwnerId = `u-wp01-other-${randomUUID()}`;
    const targetBotId = `own-wp01-target-${randomUUID()}`;
    const otherTargetBotId = `own-wp01-other-target-${randomUUID()}`;
    const now = new Date();

    for (const id of [ownerId, otherOwnerId]) {
      await handle.db.insert(userAccounts).values({
        id,
        role: 'USER',
        locale: 'en',
        enrolledAt: null,
        createdAt: now,
        updatedAt: now,
      });
    }
    await handle.db.insert(botIdentities).values([
      { id: targetBotId, kind: 'OWN', ownerUserAccountId: ownerId, createdAt: now },
      { id: otherTargetBotId, kind: 'OWN', ownerUserAccountId: otherOwnerId, createdAt: now },
    ]);
    await handle.db.insert(ownedBotConnection).values({
      id: targetBotId,
      userAccountId: ownerId,
      phoneNumber: null,
      status: 'PAIRING',
      lifecycleVersion: 0,
      createdAt: now,
      updatedAt: now,
    });
    await handle.db.insert(ownedBotConnection).values({
      id: otherTargetBotId,
      userAccountId: otherOwnerId,
      phoneNumber: null,
      status: 'PAIRING',
      lifecycleVersion: 0,
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      handle.db.insert(privateBotSessions).values({
        botId: `missing-session-${randomUUID()}`,
        userAccountId: ownerId,
        selectedTool: 'compressor',
        createdAt: now,
        updatedAt: now,
      }),
    ).rejects.toThrow();

    const receipts = new DrizzleOutboundDeliveryReceiptRepository(handle.db);
    await expect(
      receipts.createUnknownAttempt({
        id: randomUUID(),
        botId: `missing-receipt-${randomUUID()}`,
        messageType: 'TEXT',
        now,
      }),
    ).rejects.toThrow();

    await expect(
      handle.db.insert(pendingOwnBotInteractions).values({
        botId: `missing-source-${randomUUID()}`,
        userAccountId: ownerId,
        action: 'PAIRING_CODE',
        targetBotId: null,
        createdAt: now,
        updatedAt: now,
      }),
    ).rejects.toThrow();

    await expect(
      handle.db.insert(pendingOwnBotInteractions).values({
        botId: 'master-bot',
        userAccountId: ownerId,
        action: 'REVOKE_CONFIRM',
        targetBotId: `missing-target-${randomUUID()}`,
        createdAt: now,
        updatedAt: now,
      }),
    ).rejects.toThrow();
    await expect(
      handle.db.insert(pendingOwnBotInteractions).values({
        botId: 'master-bot',
        userAccountId: ownerId,
        action: 'REVOKE_CONFIRM',
        targetBotId: 'master-bot',
        createdAt: now,
        updatedAt: now,
      }),
    ).rejects.toThrow();
    await expect(
      handle.db.insert(pendingOwnBotInteractions).values({
        botId: 'master-bot',
        userAccountId: ownerId,
        action: 'REVOKE_CONFIRM',
        targetBotId: otherTargetBotId,
        createdAt: now,
        updatedAt: now,
      }),
    ).rejects.toThrow();

    await handle.db.insert(pendingOwnBotInteractions).values({
      botId: 'master-bot',
      userAccountId: ownerId,
      action: 'PAIRING_CODE',
      targetBotId: null,
      createdAt: now,
      updatedAt: now,
    });
    await handle.db.delete(pendingOwnBotInteractions).where(eq(pendingOwnBotInteractions.botId, 'master-bot'));

    await handle.db.insert(privateBotSessions).values({
      botId: targetBotId,
      userAccountId: ownerId,
      selectedTool: 'compressor',
      createdAt: now,
      updatedAt: now,
    });
    await expect(
      handle.pool.query(
        'INSERT INTO private_bot_sessions (bot_id, user_account_id, selected_tool, created_at, updated_at) ' +
          'VALUES ($1, $2, $3, $4, $4)',
        [targetBotId, ownerId, 'unsupported-tool', now],
      ),
    ).rejects.toThrow();

    await expect(
      handle.pool.query(
        'INSERT INTO outbound_delivery_receipts ' +
          '(id, bot_id, message_type, status, attempted_at, updated_at) ' +
          "VALUES ($1, $2, 'INVALID', 'UNKNOWN', $3, $3)",
        [randomUUID(), targetBotId, now],
      ),
    ).rejects.toThrow();
    await expect(
      handle.pool.query(
        'INSERT INTO outbound_delivery_receipts ' +
          '(id, bot_id, message_type, status, failure_code, attempted_at, updated_at) ' +
          "VALUES ($1, $2, 'TEXT', 'FAILED', 'invalid-code', $3, $3)",
        [randomUUID(), targetBotId, now],
      ),
    ).rejects.toThrow();

    await expect(
      handle.pool.query(
        'INSERT INTO pending_own_bot_interactions ' +
          '(bot_id, user_account_id, action, target_bot_id, created_at, updated_at) ' +
          "VALUES ('master-bot', $1, 'UNSUPPORTED_ACTION', NULL, $2, $2)",
        [ownerId, now],
      ),
    ).rejects.toThrow();
    await expect(
      handle.pool.query(
        'INSERT INTO pending_own_bot_interactions ' +
          '(bot_id, user_account_id, action, target_bot_id, created_at, updated_at) ' +
          "VALUES ('master-bot', $1, 'PAIRING_CODE', $2, $3, $3)",
        [ownerId, targetBotId, now],
      ),
    ).rejects.toThrow();

    const receiptId = randomUUID();
    await receipts.createUnknownAttempt({
      id: receiptId,
      botId: targetBotId,
      userAccountId: ownerId,
      messageType: 'TEXT',
      now,
    });
    await handle.db.insert(pendingOwnBotInteractions).values({
      botId: targetBotId,
      userAccountId: ownerId,
      action: 'PAIRING_CODE',
      targetBotId: null,
      createdAt: now,
      updatedAt: now,
    });
    await handle.db.insert(pendingOwnBotInteractions).values({
      botId: 'master-bot',
      userAccountId: ownerId,
      action: 'REVOKE_CONFIRM',
      targetBotId,
      createdAt: now,
      updatedAt: now,
    });

    await expect(handle.db.delete(botIdentities).where(eq(botIdentities.id, 'master-bot'))).rejects.toThrow();
    expect(await handle.db.select().from(botIdentities).where(eq(botIdentities.id, 'master-bot'))).toHaveLength(1);

    await handle.db.delete(botIdentities).where(eq(botIdentities.id, targetBotId));
    expect(
      await handle.db.select().from(ownedBotConnection).where(eq(ownedBotConnection.id, targetBotId)),
    ).toHaveLength(0);
    expect(
      await handle.db.select().from(privateBotSessions).where(eq(privateBotSessions.botId, targetBotId)),
    ).toHaveLength(0);
    expect(
      await handle.db.select().from(outboundDeliveryReceipts).where(eq(outboundDeliveryReceipts.id, receiptId)),
    ).toHaveLength(0);
    expect(
      await handle.db
        .select()
        .from(pendingOwnBotInteractions)
        .where(eq(pendingOwnBotInteractions.userAccountId, ownerId)),
    ).toHaveLength(0);
    expect(await handle.db.select().from(botIdentities).where(eq(botIdentities.id, otherTargetBotId))).toHaveLength(1);

    await handle.db.delete(botIdentities).where(eq(botIdentities.id, otherTargetBotId));
    await handle.db.delete(userAccounts).where(eq(userAccounts.id, ownerId));
    await handle.db.delete(userAccounts).where(eq(userAccounts.id, otherOwnerId));
  });

  it('isolates group_configs by (botId, groupJid)', async () => {
    const repo = new DrizzleGroupConfigRepository(handle.db);
    const groupJid = `${randomUUID()}@g.us`;
    const now = new Date();
    const ownerId = `u-${randomUUID()}`;
    await handle.db
      .insert(userAccounts)
      .values({ id: ownerId, role: 'USER', locale: 'en', enrolledAt: null, createdAt: now, updatedAt: now });
    await handle.db
      .insert(botIdentities)
      .values({ id: 'own-bot-1', kind: 'OWN', ownerUserAccountId: ownerId, createdAt: now });

    await repo.upsert({
      id: `gc-${randomUUID()}`,
      botId: 'master-bot',
      groupJid,
      enabled: true,
      settings: { mode: 'master' },
      createdAt: now,
      updatedAt: now,
    });

    await repo.upsert({
      id: `gc-${randomUUID()}`,
      botId: 'own-bot-1',
      groupJid,
      enabled: false,
      settings: { mode: 'own' },
      createdAt: now,
      updatedAt: now,
    });

    const masterCfg = await repo.findByBotAndGroup('master-bot', groupJid);
    const ownCfg = await repo.findByBotAndGroup('own-bot-1', groupJid);
    expect(masterCfg?.enabled).toBe(true);
    expect(ownCfg?.enabled).toBe(false);
    await handle.db.delete(botIdentities).where(eq(botIdentities.id, 'own-bot-1'));
    await handle.db.delete(userAccounts).where(eq(userAccounts.id, ownerId));
  });

  it('persists owned_bot_connections and bot_auth_states atomically', async () => {
    const ownedRepo = new DrizzleOwnedBotRepository(handle.db);
    const authRepo = new DrizzleBotAuthStateRepository(handle.db);
    const groupRepo = new DrizzleGroupConfigRepository(handle.db);
    const botId = `bot-${randomUUID()}`;
    const userId = `u-${randomUUID()}`;
    const now = new Date();
    await handle.db
      .insert(userAccounts)
      .values({ id: userId, role: 'USER', locale: 'en', enrolledAt: null, createdAt: now, updatedAt: now });

    await ownedRepo.insert({
      id: botId,
      userAccountId: userId,
      phoneNumber: `+6281${Math.floor(10000000 + Math.random() * 89999999)}`,
      status: 'PAIRING',
      createdAt: now,
      updatedAt: now,
    });
    expect((await ownedRepo.findByUserAccountId(userId))?.id).toBe(botId);

    const fakeCipher = randomBytes(16).toString('base64');
    await authRepo.upsertEncrypted({
      botId,
      encryptedCreds: fakeCipher,
      encryptedKeys: fakeCipher,
      keyVersion: 1,
      createdAt: now,
      updatedAt: now,
    });
    expect((await authRepo.findByBotId(botId))?.encryptedCreds).toBe(fakeCipher);

    const groupJid = `${randomUUID()}@g.us`;
    await groupRepo.upsert({
      id: `gc-${randomUUID()}`,
      botId,
      groupJid,
      enabled: true,
      settings: {},
      createdAt: now,
      updatedAt: now,
    });
    expect(await groupRepo.findByBotAndGroup(botId, groupJid)).toBeDefined();

    await handle.db.delete(botIdentities).where(eq(botIdentities.id, botId));
    expect(await ownedRepo.findByUserAccountId(userId)).toBeUndefined();
    expect(await authRepo.findByBotId(botId)).toBeUndefined();
    expect(await groupRepo.findByBotAndGroup(botId, groupJid)).toBeUndefined();
    await handle.db.delete(userAccounts).where(eq(userAccounts.id, userId));
  });

  it('permits QR NULL phone numbers and rejects invalid numbers or statuses', async () => {
    const ownedRepo = new DrizzleOwnedBotRepository(handle.db);
    const botId = `bot-qr-${randomUUID()}`;
    const userId = `u-qr-${randomUUID()}`;
    const now = new Date();
    await handle.db
      .insert(userAccounts)
      .values({ id: userId, role: 'USER', locale: 'en', enrolledAt: null, createdAt: now, updatedAt: now });
    await ownedRepo.insert({
      id: botId,
      userAccountId: userId,
      status: 'PAIRING',
      createdAt: now,
      updatedAt: now,
    });
    expect((await ownedRepo.findByUserAccountId(userId))?.phoneNumber).toBeUndefined();

    await expect(
      handle.pool.query('UPDATE owned_bot_connections SET phone_number = $2 WHERE id = $1', [botId, '08123456789']),
    ).rejects.toThrow();

    for (const status of ['CONNECTED', 'DISCONNECTED', 'STOPPED', 'AUTH_FAILED']) {
      await expect(
        handle.pool.query('UPDATE owned_bot_connections SET status = $2 WHERE id = $1', [botId, status]),
      ).rejects.toThrow();
    }

    await handle.db.delete(botIdentities).where(eq(botIdentities.id, botId));
    await handle.db.delete(userAccounts).where(eq(userAccounts.id, userId));
  });

  it('enforces complete and valid OWN BOT provider identity tuples and non-negative lifecycle versions', async () => {
    const ownedRepo = new DrizzleOwnedBotRepository(handle.db);
    const botId = `bot-identity-guard-${randomUUID()}`;
    const userId = `u-identity-guard-${randomUUID()}`;
    const now = new Date();
    await handle.db
      .insert(userAccounts)
      .values({ id: userId, role: 'USER', locale: 'en', enrolledAt: null, createdAt: now, updatedAt: now });
    await ownedRepo.insert({
      id: botId,
      userAccountId: userId,
      status: 'PAIRING',
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      handle.pool.query('UPDATE owned_bot_connections SET provider_identity_provider = $2 WHERE id = $1', [
        botId,
        'baileys',
      ]),
    ).rejects.toThrow();
    await expect(
      handle.pool.query(
        'UPDATE owned_bot_connections SET provider_identity_provider = $2, provider_identity_kind = $3, ' +
          'provider_identity_value = $4 WHERE id = $1',
        [botId, 'other-provider', 'jid', '628123456789@s.whatsapp.net'],
      ),
    ).rejects.toThrow();

    await handle.pool.query(
      'UPDATE owned_bot_connections SET provider_identity_provider = $2, provider_identity_kind = $3, ' +
        'provider_identity_value = $4 WHERE id = $1',
      [botId, 'baileys', 'jid', '628123456789@s.whatsapp.net'],
    );
    await expect(
      handle.pool.query('UPDATE owned_bot_connections SET provider_identity_value = NULL WHERE id = $1', [botId]),
    ).rejects.toThrow();
    await expect(
      handle.pool.query('UPDATE owned_bot_connections SET lifecycle_version = -1 WHERE id = $1', [botId]),
    ).rejects.toThrow();

    await handle.db.delete(botIdentities).where(eq(botIdentities.id, botId));
    await handle.db.delete(userAccounts).where(eq(userAccounts.id, userId));
  });

  it('rejects stale lifecycle writes with PostgreSQL compare-and-swap semantics', async () => {
    const ownedRepo = new DrizzleOwnedBotRepository(handle.db);
    const botId = `bot-cas-${randomUUID()}`;
    const userId = `u-cas-${randomUUID()}`;
    const now = new Date();
    await handle.db
      .insert(userAccounts)
      .values({ id: userId, role: 'USER', locale: 'en', enrolledAt: null, createdAt: now, updatedAt: now });
    await ownedRepo.insert({ id: botId, userAccountId: userId, status: 'PAIRING', createdAt: now, updatedAt: now });

    const generationOneVersion = await ownedRepo.claimLifecycleVersion(botId);
    const staleRecord = {
      id: botId,
      userAccountId: userId,
      status: 'CONNECTED' as const,
      lifecycleVersion: generationOneVersion,
      providerIdentity: { provider: 'baileys' as const, kind: 'jid' as const, value: `${randomUUID()}@s.whatsapp.net` },
      phoneNumber: `+6281${Math.floor(10000000 + Math.random() * 89999999)}`,
      createdAt: now,
      updatedAt: now,
    };

    let releaseStaleWrite!: () => void;
    const staleWriteBarrier = new Promise<void>((resolve) => {
      releaseStaleWrite = resolve;
    });
    const staleWrite = (async () => {
      await staleWriteBarrier;
      return ownedRepo.update(staleRecord, generationOneVersion, 'PAIRING');
    })();

    const generationTwoVersion = await ownedRepo.claimLifecycleVersion(botId);
    releaseStaleWrite();
    await expect(staleWrite).rejects.toMatchObject({
      name: 'OwnedBotLifecycleConflictError',
      reason: 'VERSION_MISMATCH',
    });

    const afterStaleWrite = await ownedRepo.findByUserAccountId(userId);
    expect(afterStaleWrite?.status).toBe('PAIRING');
    expect(afterStaleWrite?.lifecycleVersion).toBe(generationTwoVersion);

    const activeRecord = {
      ...staleRecord,
      lifecycleVersion: generationTwoVersion,
      updatedAt: new Date(),
    };
    await ownedRepo.update(activeRecord, generationTwoVersion, 'PAIRING');
    expect((await ownedRepo.findByUserAccountId(userId))?.status).toBe('CONNECTED');

    const [concurrentVersionA, concurrentVersionB] = await Promise.all([
      ownedRepo.claimLifecycleVersion(botId),
      ownedRepo.claimLifecycleVersion(botId),
    ]);
    expect(concurrentVersionA).not.toBe(concurrentVersionB);
    const latestConcurrentVersion = Math.max(concurrentVersionA, concurrentVersionB);
    await expect(
      ownedRepo.update(
        { ...activeRecord, status: 'PAIRING', lifecycleVersion: generationTwoVersion },
        generationTwoVersion,
        'CONNECTED',
      ),
    ).rejects.toMatchObject({ name: 'OwnedBotLifecycleConflictError', reason: 'VERSION_MISMATCH' });
    expect((await ownedRepo.findByUserAccountId(userId))?.lifecycleVersion).toBe(latestConcurrentVersion);

    await handle.db.delete(botIdentities).where(eq(botIdentities.id, botId));
    await handle.db.delete(userAccounts).where(eq(userAccounts.id, userId));
  });

  it('cascades all bot-scoped records when a canonical OWN BOT identity is deleted', async () => {
    const ownedRepo = new DrizzleOwnedBotRepository(handle.db);
    const authRepo = new DrizzleBotAuthStateRepository(handle.db);
    const groupRepo = new DrizzleGroupConfigRepository(handle.db);
    const botId = `bot-revoke-${randomUUID()}`;
    const userId = `u-revoke-${randomUUID()}`;
    const groupJid = `${randomUUID()}@g.us`;
    const now = new Date();
    await handle.db
      .insert(userAccounts)
      .values({ id: userId, role: 'USER', locale: 'en', enrolledAt: null, createdAt: now, updatedAt: now });
    await ownedRepo.insert({
      id: botId,
      userAccountId: userId,
      phoneNumber: '+6281234567890',
      status: 'CONNECTED',
      createdAt: now,
      updatedAt: now,
    });
    await authRepo.upsertEncrypted({
      botId,
      encryptedCreds: 'encrypted-creds-test',
      encryptedKeys: 'encrypted-keys-test',
      keyVersion: 1,
      createdAt: now,
      updatedAt: now,
    });
    await groupRepo.upsert({
      id: `gc-${randomUUID()}`,
      botId,
      groupJid,
      enabled: true,
      settings: {},
      createdAt: now,
      updatedAt: now,
    });

    await handle.db.delete(botIdentities).where(eq(botIdentities.id, botId));

    const connection = await handle.pool.query('SELECT id FROM owned_bot_connections WHERE id = $1', [botId]);
    const authState = await authRepo.findByBotId(botId);
    const groupConfig = await groupRepo.findByBotAndGroup(botId, groupJid);
    const owner = await handle.db.select().from(userAccounts).where(eq(userAccounts.id, userId));
    expect(connection.rowCount).toBe(0);
    expect(authState).toBeUndefined();
    expect(groupConfig).toBeUndefined();
    expect(owner).toHaveLength(1);
    await handle.db.delete(userAccounts).where(eq(userAccounts.id, userId));
  });

  it('rolls back transactions on error', async () => {
    const userId = `u-rollback-${randomUUID()}`;
    await expect(
      handle.db.transaction(async (tx) => {
        await tx.insert(userAccounts).values({
          id: userId,
          role: 'USER',
          locale: 'en',
          enrolledAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        throw new Error('force-rollback');
      }),
    ).rejects.toThrow('force-rollback');

    const rows = await handle.db.select().from(userAccounts).where(eq(userAccounts.id, userId));
    expect(rows).toHaveLength(0);
  });

  it('enforces atomic 10/group/UTC-day search quota under concurrent requests', async () => {
    const repo = new DrizzleAiSearchQuotaRepository(handle.db);
    const groupId = `group-quota-${randomUUID()}@g.us`;
    const now = new Date('2027-01-02T12:00:00.000Z');

    const results = await Promise.all(Array.from({ length: 15 }, () => repo.tryConsume(groupId, now)));
    const allowedCount = results.filter((r) => r.allowed).length;
    const rejectedCount = results.filter((r) => !r.allowed).length;

    expect(allowedCount).toBe(10);
    expect(rejectedCount).toBe(5);
  });

  it('purges AI usage metadata older than 7 days in UTC', async () => {
    const repo = new DrizzleAiUsageMetadataRepository(handle.db);
    const accountId = `u-usage-${randomUUID()}`;
    const oldDate = new Date('2027-01-01T00:00:00.000Z');
    const afterSevenDays = new Date('2027-01-08T00:00:01.000Z');

    await repo.record({
      accountId,
      correlationId: `corr-old-${randomUUID()}`,
      provider: 'alibaba-cloud',
      model: 'qwen-plus',
      capability: 'text',
      status: 'completed',
      durationMs: 120,
      now: oldDate,
    });

    const purged = await repo.purgeExpired(afterSevenDays);
    expect(purged).toBeGreaterThanOrEqual(1);

    const remaining = await repo.listByAccount(accountId);
    expect(remaining).toHaveLength(0);
  });
});
