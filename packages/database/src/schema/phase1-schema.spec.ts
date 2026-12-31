import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it, vi } from 'vitest';

import {
  botAuthStates,
  botIdentities,
  DrizzleBotAuthStateRepository,
  DrizzleGroupConfigRepository,
  DrizzleOwnedBotRepository,
  DrizzleUserAccountRepository,
  groupConfigs,
  outboundDeliveryReceipts,
  pendingOwnBotInteractions,
  privateBotSessions,
  ownedBotConnection,
  ownedBotConnectionStatus,
  userAccounts,
  userIdentities,
  type DatabaseClient,
} from '../index.js';

describe('Phase 1 Database Schemas & Migration', () => {
  it('defines unique constraints for JID/LID identities, (botId, groupJid), and owned bots', () => {
    const identityIndexes = getTableConfig(userIdentities).indexes.map((i) => i.config.name);
    expect(identityIndexes).toContain('user_identities_provider_kind_value_uq');

    const groupIndexes = getTableConfig(groupConfigs).indexes.map((i) => i.config.name);
    expect(groupIndexes).toContain('group_configs_bot_id_group_jid_uq');

    const ownedBotChecks = getTableConfig(ownedBotConnection).checks.map((c) => c.name);
    expect(ownedBotChecks).toEqual(
      expect.arrayContaining([
        'owned_bot_connections_phone_number_e164_ck',
        'owned_bot_connections_lifecycle_version_ck',
        'owned_bot_connections_provider_identity_ck',
      ]),
    );

    const ownedBotIndexes = getTableConfig(ownedBotConnection).indexes.map((i) => i.config.name);
    expect(ownedBotIndexes).toContain('owned_bot_connections_user_account_id_uq');
    expect(ownedBotIndexes).toContain('owned_bot_connections_active_phone_number_uq');

    expect(getTableConfig(privateBotSessions).checks.map((c) => c.name)).toContain(
      'private_bot_sessions_selected_tool_ck',
    );
    expect(getTableConfig(outboundDeliveryReceipts).checks.map((c) => c.name)).toEqual(
      expect.arrayContaining([
        'outbound_delivery_receipts_message_type_ck',
        'outbound_delivery_receipts_status_ck',
        'outbound_delivery_receipts_failure_code_ck',
      ]),
    );
    expect(getTableConfig(pendingOwnBotInteractions).checks.map((c) => c.name)).toEqual(
      expect.arrayContaining([
        'pending_own_bot_interactions_action_ck',
        'pending_own_bot_interactions_target_ck',
      ]),
    );

    expect(getTableConfig(botIdentities).name).toBe('bot_identities');
    expect(getTableConfig(botIdentities).indexes.map((i) => i.config.name)).toEqual(
      expect.arrayContaining(['bot_identities_owner_uq', 'bot_identities_master_singleton_uq']),
    );
    expect(getTableConfig(ownedBotConnection).foreignKeys.map((fk) => fk.getName())).toContain(
      'owned_bot_connections_identity_owner_fk',
    );
    expect(getTableConfig(userAccounts).name).toBe('user_accounts');
    expect(getTableConfig(botAuthStates).name).toBe('bot_auth_states');
    expect(getTableConfig(botAuthStates).foreignKeys.map((fk) => fk.getName())).toContain(
      'bot_auth_states_bot_identity_fk',
    );
    expect(getTableConfig(groupConfigs).foreignKeys.map((fk) => fk.getName())).toContain(
      'group_configs_bot_identity_fk',
    );
    expect(getTableConfig(privateBotSessions).foreignKeys.map((fk) => fk.getName())).toContain(
      'private_bot_sessions_bot_identity_fk',
    );
    expect(getTableConfig(outboundDeliveryReceipts).foreignKeys.map((fk) => fk.getName())).toContain(
      'outbound_delivery_receipts_bot_identity_fk',
    );
    expect(getTableConfig(outboundDeliveryReceipts).indexes.map((i) => i.config.name)).toContain(
      'outbound_delivery_receipts_bot_id_idx',
    );
    expect(getTableConfig(pendingOwnBotInteractions).foreignKeys.map((fk) => fk.getName())).toEqual(
      expect.arrayContaining([
        'pending_own_bot_interactions_bot_identity_fk',
        'pending_own_bot_interactions_target_owned_bot_fk',
      ]),
    );
    expect(getTableConfig(pendingOwnBotInteractions).indexes.map((i) => i.config.name)).toContain(
      'pending_own_bot_interactions_target_bot_user_idx',
    );
  });

  it('includes an idempotent versioned SQL migration for Phase 1 tables', () => {
    const sqlPath = join(process.cwd(), 'packages', 'database', 'drizzle', '0001_phase1_foundation.sql');
    const sql = readFileSync(sqlPath, 'utf8');

    expect(sql).toContain('CREATE TABLE IF NOT EXISTS "owned_bot_connections"');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS "user_accounts"');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS "user_identities"');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS "group_configs"');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS "bot_auth_states"');
    expect(sql).toContain('CREATE UNIQUE INDEX IF NOT EXISTS "user_identities_provider_kind_value_uq"');
    expect(sql).toContain('CREATE UNIQUE INDEX IF NOT EXISTS "group_configs_bot_id_group_jid_uq"');
  });

  it('registers the Phase 5 QR migration in the active Drizzle migration directory', () => {
    const migrationPath = join(process.cwd(), 'packages', 'database', 'drizzle', '0002_phase5_qr_pairing.sql');
    const statusGuardPath = join(
      process.cwd(),
      'packages',
      'database',
      'drizzle',
      '0003_phase5_phone_status_guard.sql',
    );
    const journalPath = join(process.cwd(), 'packages', 'database', 'drizzle', 'meta', '_journal.json');
    const migration = readFileSync(migrationPath, 'utf8');
    const statusGuard = readFileSync(statusGuardPath, 'utf8');
    const journal = readFileSync(journalPath, 'utf8');

    expect(migration).toContain('ALTER COLUMN "phone_number" DROP NOT NULL');
    expect(migration).toContain('"phone_number" IS NULL');
    expect(journal).toContain('0002_phase5_qr_pairing');
    expect(journal).toContain('0003_phase5_phone_status_guard');
    expect(statusGuard).toContain('"phone_number" IS NULL AND "status" = \'PAIRING\'');
  });

  it('registers the canonical bot identity migration and its cascade references', () => {
    const migrationPath = join(process.cwd(), 'packages', 'database', 'drizzle', '0005_canonical_bot_identity.sql');
    const migration = readFileSync(migrationPath, 'utf8');
    const journal = readFileSync(
      join(process.cwd(), 'packages', 'database', 'drizzle', 'meta', '_journal.json'),
      'utf8',
    );
    expect(migration).toContain('CREATE TABLE "bot_identities"');
    expect(migration).toContain('owned_bot_connections_identity_owner_fk');
    expect(migration).toContain('bot_auth_states_bot_identity_fk');
    expect(migration).toContain('group_configs_bot_identity_fk');
    expect(migration).toContain('RAISE EXCEPTION');
    expect(journal).toContain('0005_canonical_bot_identity');
  });

  it('keeps DISCONNECTED out of the durable OWN BOT lifecycle', () => {
    expect(ownedBotConnectionStatus.enumValues).toEqual(['PAIRING', 'CONNECTED']);
    const migration = readFileSync(
      join(process.cwd(), 'packages', 'database', 'drizzle', '0006_persistent_owned_bot_lifecycle.sql'),
      'utf8',
    );
    const journal = readFileSync(
      join(process.cwd(), 'packages', 'database', 'drizzle', 'meta', '_journal.json'),
      'utf8',
    );
    expect(migration).toContain("WHEN \"status\"::text = 'DISCONNECTED' THEN 'CONNECTED'");
    expect(migration).toContain('DROP COLUMN IF EXISTS "disconnected_at"');
    expect(migration).toContain('DELETE FROM "bot_identities" bi');
    expect(journal).toContain('0006_persistent_owned_bot_lifecycle');
  });

  it('registers the provider identity consistency migration', () => {
    const migration = readFileSync(
      join(process.cwd(), 'packages', 'database', 'drizzle', '0007_owned_bot_provider_identity_guard.sql'),
      'utf8',
    );
    const journal = readFileSync(
      join(process.cwd(), 'packages', 'database', 'drizzle', 'meta', '_journal.json'),
      'utf8',
    );
    expect(migration).toContain('owned_bot_connections_provider_identity_ck');
    expect(migration).toContain('RAISE EXCEPTION');
    expect(journal).toContain('0007_owned_bot_provider_identity_guard');
  });

  it('registers WP-01 bot-scoped identity constraints and MASTER deletion protection', () => {
    const migration = readFileSync(
      join(process.cwd(), 'packages', 'database', 'drizzle', '0010_bot_scoped_canonical_identity_fks.sql'),
      'utf8',
    );
    const journal = readFileSync(
      join(process.cwd(), 'packages', 'database', 'drizzle', 'meta', '_journal.json'),
      'utf8',
    );
    expect(migration).toContain('private_bot_sessions_bot_identity_fk');
    expect(migration).toContain('outbound_delivery_receipts_bot_identity_fk');
    expect(migration).toContain('pending_own_bot_interactions_bot_identity_fk');
    expect(migration).toContain('pending_own_bot_interactions_target_owned_bot_fk');
    expect(migration).toContain('protect_master_bot_identity_delete');
    expect(migration).toContain('bot_identities_protect_master_delete_trg');
    expect(migration).toContain('target must be an OWN BOT owned by the interaction user');
    expect(journal).toContain('0010_bot_scoped_canonical_identity_fks');
  });

  it('constructs Drizzle repositories and delegates queries cleanly', async () => {
    const limit = vi.fn().mockResolvedValue([]);
    const where = vi.fn().mockReturnValue({ limit });
    const innerJoin = vi.fn().mockReturnValue({ where });
    const from = vi.fn().mockReturnValue({ where, innerJoin });
    const select = vi.fn().mockReturnValue({ from });
    const onConflictDoUpdate = vi.fn().mockResolvedValue(undefined);
    const values = vi.fn().mockReturnValue({ onConflictDoUpdate });
    const insert = vi.fn().mockReturnValue({ values });
    const updateWhere = vi.fn().mockResolvedValue(undefined);
    const set = vi.fn().mockReturnValue({ where: updateWhere });
    const update = vi.fn().mockReturnValue({ set });
    const delWhere = vi.fn().mockResolvedValue(undefined);
    const del = vi.fn().mockReturnValue({ where: delWhere });
    const transaction = vi.fn(async (cb: (tx: unknown) => Promise<void>) => cb({ insert }));

    const mockDb = { select, insert, update, delete: del, transaction } as unknown as DatabaseClient;

    const ownedBotRepo = new DrizzleOwnedBotRepository(mockDb);
    expect(await ownedBotRepo.findByUserAccountId('u1')).toBeUndefined();

    const now = new Date();
    await ownedBotRepo.insert({
      id: 'own-1',
      userAccountId: 'u1',
      status: 'PAIRING',
      createdAt: now,
      updatedAt: now,
    });
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(insert).toHaveBeenCalledTimes(2);
    await ownedBotRepo.deleteByBotId('own-1');
    expect(del).toHaveBeenCalled();

    const userRepo = new DrizzleUserAccountRepository(mockDb);
    expect(await userRepo.findByIdentity({ provider: 'baileys', kind: 'lid', value: '123@lid' })).toBeUndefined();

    const groupRepo = new DrizzleGroupConfigRepository(mockDb);
    expect(await groupRepo.findByBotAndGroup('master-bot', '123@g.us')).toBeUndefined();

    const authRepo = new DrizzleBotAuthStateRepository(mockDb);
    await authRepo.upsertEncrypted({
      botId: 'own-1',
      encryptedCreds: '{"ciphertext":"a"}',
      encryptedKeys: '{"ciphertext":"b"}',
      keyVersion: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    expect(insert).toHaveBeenCalled();
    expect(onConflictDoUpdate).toHaveBeenCalled();
  });
});
