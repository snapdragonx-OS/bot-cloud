import { describe, expect, it, vi } from 'vitest';
import type { ProviderIdentity } from '@bot-cloud/contracts';

import { processInboundMessage, resolveInitialInteraction, resolveSenderRole } from './index.js';

const ownerJid: ProviderIdentity = {
  provider: 'baileys',
  kind: 'jid',
  value: '6281234567890@s.whatsapp.net',
};

describe('resolveSenderRole', () => {
  it('recognizes an exact registered OWNER provider identity', () => {
    expect(resolveSenderRole(ownerJid, [ownerJid])).toEqual({
      role: 'OWNER',
      reason: 'registered-owner-identity-match',
    });
  });

  it('does not treat a phone-number alias as sufficient OWNER proof', () => {
    const differentIdentity: ProviderIdentity = {
      provider: 'baileys',
      kind: 'jid',
      value: '6281234567899@s.whatsapp.net',
    };
    expect(resolveSenderRole(differentIdentity, [ownerJid])).toEqual({
      role: 'USER',
      reason: 'non-owner-identity',
    });
  });

  it('does not conflate JID and LID identity forms', () => {
    const lid: ProviderIdentity = {
      provider: 'baileys',
      kind: 'lid',
      value: '123456789012345@lid',
    };
    expect(resolveSenderRole(lid, [ownerJid])).toEqual({
      role: 'USER',
      reason: 'non-owner-identity',
    });
  });

  it('defaults to USER when no verified OWNER identity is registered', () => {
    expect(resolveSenderRole(ownerJid, [])).toEqual({
      role: 'USER',
      reason: 'non-owner-identity',
    });
  });
});

describe('processInboundMessage', () => {
  it('passes content directly to the current in-memory handler', async () => {
    const handler = vi.fn(async (content: string) => content.toUpperCase());
    const result = await processInboundMessage(
      {
        providerMessageId: 'provider-message-1',
        sender: ownerJid,
        content: 'hello',
        receivedAt: new Date('2026-12-26T07:00:00.000Z'),
      },
      handler,
    );

    expect(result).toBe('HELLO');
    expect(handler).toHaveBeenCalledWith('hello', ownerJid);
  });
});

describe('resolveInitialInteraction', () => {
  it('requires locale selection before entering OWNER flow', () => {
    expect(resolveInitialInteraction(ownerJid, [ownerJid], undefined, false)).toEqual({
      next: 'SELECT_LOCALE',
      role: 'OWNER',
    });
  });

  it('routes a new USER to first-contact flow after locale selection', () => {
    const user: ProviderIdentity = {
      provider: 'baileys',
      kind: 'jid',
      value: '6281234567899@s.whatsapp.net',
    };
    expect(resolveInitialInteraction(user, [ownerJid], 'id', false)).toEqual({
      next: 'USER_FIRST_CONTACT',
      role: 'USER',
      locale: 'id',
    });
  });

  it('routes an enrolled USER to the normal experience', () => {
    const user: ProviderIdentity = {
      provider: 'baileys',
      kind: 'jid',
      value: '6281234567899@s.whatsapp.net',
    };
    expect(resolveInitialInteraction(user, [ownerJid], 'en', true)).toEqual({
      next: 'USER_HOME',
      role: 'USER',
      locale: 'en',
    });
  });
});
