import { describe, expect, it } from 'vitest';
import { OwnedBotService, SharedCapabilityCatalog, type OwnedBotRecord, type OwnedBotRepository } from './owned-bot.js';

class InMemoryOwnedBotRepository implements OwnedBotRepository {
  private readonly records = new Map<string, OwnedBotRecord>();

  async findByUserAccountId(userAccountId: string): Promise<OwnedBotRecord | undefined> {
    return [...this.records.values()].find((record) => record.userAccountId === userAccountId);
  }

  async findActiveByPhoneNumber(phoneNumber: string): Promise<OwnedBotRecord | undefined> {
    return [...this.records.values()].find(
      (record) => record.phoneNumber === phoneNumber,
    );
  }

  async insert(record: OwnedBotRecord): Promise<void> {
    this.records.set(record.id, record);
  }

  async update(record: OwnedBotRecord): Promise<void> {
    this.records.set(record.id, record);
  }

  async deleteByBotId(botId: string): Promise<void> {
    this.records.delete(botId);
  }
}

function createService() {
  let sequence = 0;
  const repository = new InMemoryOwnedBotRepository();
  const service = new OwnedBotService({
    repository,
    idGenerator: { generate: () => `owned-bot-${++sequence}` },
  });
  return { service, repository };
}

const identity = { provider: 'baileys' as const, kind: 'jid' as const, value: '6281234567890@s.whatsapp.net' };

describe('OWN BOT lifecycle', () => {
  it('creates one pairing request for a user and connects after provider confirmation', async () => {
    const { service } = createService();
    const pairing = await service.requestPairing({
      userAccountId: 'user-1',
      phoneNumber: '+6281234567890',
    });

    expect(pairing.status).toBe('PAIRING');
    const connected = await service.markConnected({
      userAccountId: 'user-1',
      providerIdentity: identity,
      verifiedPhoneNumber: '+6281234567890',
    });

    expect(connected.status).toBe('CONNECTED');
    expect(connected.providerIdentity).toEqual(identity);
  });

  it('rejects a second number for the same user', async () => {
    const { service } = createService();
    await service.requestPairing({ userAccountId: 'user-1', phoneNumber: '+6281234567890' });

    await expect(service.requestPairing({ userAccountId: 'user-1', phoneNumber: '+6281111111111' })).rejects.toThrow(
      'already has an OWN BOT',
    );
  });

  it('rejects a number already assigned to another active user', async () => {
    const { service } = createService();
    await service.requestPairing({ userAccountId: 'user-1', phoneNumber: '+6281234567890' });

    await expect(service.requestPairing({ userAccountId: 'user-2', phoneNumber: '+6281234567890' })).rejects.toThrow(
      'already assigned',
    );
  });

  it('keeps the logical lifecycle connected and revokes the complete OWN BOT identity', async () => {
    const { service, repository } = createService();
    const pairing = await service.requestPairing({ userAccountId: 'user-1', phoneNumber: '+6281234567890' });
    await service.markConnected({
      userAccountId: 'user-1',
      providerIdentity: identity,
      verifiedPhoneNumber: '+6281234567890',
    });

    await service.revoke({ userAccountId: 'user-1', botId: pairing.id });
    expect(await repository.findByUserAccountId('user-1')).toBeUndefined();
    await expect(service.revoke({ userAccountId: 'user-1', botId: pairing.id })).resolves.toBeUndefined();
  });

  it('abandons only unpaired provisioning records', async () => {
    const { service, repository } = createService();
    const pairing = await service.requestPairing({ userAccountId: 'user-1' });
    await service.abandonPairing({ userAccountId: 'user-1', botId: pairing.id });
    expect(await repository.findByUserAccountId('user-1')).toBeUndefined();
  });

  it('requires provider-confirmed pairing before marking a bot connected', async () => {
    const { service } = createService();
    await service.requestPairing({ userAccountId: 'user-1', phoneNumber: '+6281234567890' });

    await expect(
      service.markConnected({
        userAccountId: 'user-1',
        providerIdentity: { provider: 'baileys', kind: 'jid', value: '' },
        verifiedPhoneNumber: '+6281234567890',
      }),
    ).rejects.toThrow('valid Baileys provider identity');
  });

  it('rejects a paired number that differs from the requested number', async () => {
    const { service } = createService();
    await service.requestPairing({ userAccountId: 'user-1', phoneNumber: '+6281234567890' });

    await expect(
      service.markConnected({
        userAccountId: 'user-1',
        providerIdentity: identity,
        verifiedPhoneNumber: '+6281111111111',
      }),
    ).rejects.toThrow('does not match');
  });

  it('validates E.164 phone numbers', async () => {
    const { service } = createService();
    await expect(service.requestPairing({ userAccountId: 'user-1', phoneNumber: '081234567890' })).rejects.toThrow(
      'E.164',
    );
  });
});

describe('shared capability catalog', () => {
  it('models both capabilities but enables SHARED_GRUP by default', () => {
    const catalog = new SharedCapabilityCatalog();

    expect(catalog.isEnabled('SHARED_GRUP')).toBe(true);
    expect(catalog.isEnabled('SHARED_PRIVATE')).toBe(false);
    expect(catalog.listEnabled()).toEqual(['SHARED_GRUP']);
  });

  it('can enable SHARED_PRIVATE later without changing the catalog contract', () => {
    const catalog = new SharedCapabilityCatalog(['SHARED_PRIVATE', 'SHARED_GRUP']);

    expect(catalog.isEnabled('SHARED_PRIVATE')).toBe(true);
    expect(catalog.isEnabled('SHARED_GRUP')).toBe(true);
  });

  it('rejects use of a capability that is not enabled', () => {
    const catalog = new SharedCapabilityCatalog();
    expect(() => catalog.assertEnabled('SHARED_PRIVATE')).toThrow('not enabled');
  });
});
