import { describe, expect, it } from 'vitest';
import type { ProviderIdentity } from '@bot-cloud/contracts';

import { resolveSenderRole } from './index.js';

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
