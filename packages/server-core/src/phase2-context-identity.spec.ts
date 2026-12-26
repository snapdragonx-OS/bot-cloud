import { describe, expect, it, vi } from 'vitest';
import type { BotOutboundSender, ProviderIdentity } from '@bot-cloud/contracts';

import {
  createBotExecutionContext,
  IdentityResolutionService,
  type PersistentUserAccount,
  type UserIdentityRepository,
} from './index.js';

function makeSender(botId: string): BotOutboundSender {
  return {
    botId,
    sendText: vi.fn().mockResolvedValue(undefined),
    sendButtons: vi.fn().mockResolvedValue(undefined),
    sendImage: vi.fn().mockResolvedValue(undefined),
    sendDocument: vi.fn().mockResolvedValue(undefined),
  };
}

describe('Phase 2 BotExecutionContext & IdentityResolutionService', () => {
  it('binds BotExecutionContext to its own botId and rejects cross-bot senders', () => {
    const sender: ProviderIdentity = { provider: 'baileys', kind: 'jid', value: '62811@s.whatsapp.net' };
    const ctx = createBotExecutionContext({
      botId: 'master-bot',
      botKind: 'MASTER_BOT',
      chatJid: '62811@s.whatsapp.net',
      isGroup: false,
      sender,
      outboundSender: makeSender('master-bot'),
    });

    expect(ctx.botId).toBe('master-bot');
    expect(ctx.outboundSender.botId).toBe('master-bot');

    expect(() =>
      createBotExecutionContext({
        botId: 'own-bot-1',
        botKind: 'OWN_BOT',
        chatJid: '123@g.us',
        isGroup: true,
        sender,
        participantIdentity: sender,
        outboundSender: makeSender('master-bot'),
      }),
    ).toThrow(/Cross-bot sender mismatch/);
  });

  it('resolves JID, LID, multiple identities to the same account, unknown identities, and OWNER/USER roles', async () => {
    const account: PersistentUserAccount = {
      id: 'user-1',
      role: 'USER',
      locale: 'id',
      enrolledAt: new Date(),
    };
    const jid: ProviderIdentity = { provider: 'baileys', kind: 'jid', value: '62812@s.whatsapp.net' };
    const lid: ProviderIdentity = { provider: 'baileys', kind: 'lid', value: '998877@lid' };
    const ownerJid: ProviderIdentity = { provider: 'baileys', kind: 'jid', value: '62899@s.whatsapp.net' };

    const repo: UserIdentityRepository = {
      findByIdentity: async (id) => (id.value === jid.value || id.value === lid.value ? account : undefined),
    };

    const service = new IdentityResolutionService(repo);
    const resolvedJid = await service.resolve(jid, [ownerJid]);
    const resolvedLid = await service.resolve(lid, [ownerJid]);
    const resolvedUnknown = await service.resolve({ provider: 'baileys', kind: 'jid', value: '000@s.whatsapp.net' }, [
      ownerJid,
    ]);
    const resolvedOwner = await service.resolve(ownerJid, [ownerJid]);

    expect(resolvedJid).toEqual({ role: 'USER', userAccountId: 'user-1', savedLocale: 'id', isAlreadyEnrolled: true });
    expect(resolvedLid).toEqual({ role: 'USER', userAccountId: 'user-1', savedLocale: 'id', isAlreadyEnrolled: true });
    expect(resolvedUnknown).toEqual({ role: 'USER', isAlreadyEnrolled: false });
    expect(resolvedOwner.role).toBe('OWNER');
  });
});
