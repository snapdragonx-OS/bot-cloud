import { describe, expect, it } from 'vitest';

import { extractInboundIdentity, extractPhoneNumberFromBaileysIdentity } from './baileys.transport.js';

describe('Phase 2 Baileys Inbound Identity Extraction', () => {
  it('extracts private JID and LID messages without group participant', () => {
    const jidResult = extractInboundIdentity('master-bot', { remoteJid: '628111@s.whatsapp.net' });
    expect(jidResult).toEqual({
      botId: 'master-bot',
      chatJid: '628111@s.whatsapp.net',
      isGroup: false,
      sender: { provider: 'baileys', kind: 'jid', value: '628111@s.whatsapp.net' },
    });

    const lidResult = extractInboundIdentity('master-bot', { remoteJid: '12345@lid' });
    expect(lidResult).toEqual({
      botId: 'master-bot',
      chatJid: '12345@lid',
      isGroup: false,
      sender: { provider: 'baileys', kind: 'lid', value: '12345@lid' },
    });
  });

  it('preserves both chatJid and participantIdentity for group JID and LID senders', () => {
    const groupJid = extractInboundIdentity('master-bot', {
      remoteJid: '120363000@g.us',
      participant: '628222@s.whatsapp.net',
    });
    expect(groupJid).toEqual({
      botId: 'master-bot',
      chatJid: '120363000@g.us',
      isGroup: true,
      sender: { provider: 'baileys', kind: 'jid', value: '628222@s.whatsapp.net' },
      participantIdentity: { provider: 'baileys', kind: 'jid', value: '628222@s.whatsapp.net' },
    });

    const groupLid = extractInboundIdentity('own-bot-1', {
      remoteJid: '120363000@g.us',
      participant: '555666@lid',
    });
    expect(groupLid).toEqual({
      botId: 'own-bot-1',
      chatJid: '120363000@g.us',
      isGroup: true,
      sender: { provider: 'baileys', kind: 'lid', value: '555666@lid' },
      participantIdentity: { provider: 'baileys', kind: 'lid', value: '555666@lid' },
    });
  });
});


describe('Baileys connected phone identity verification', () => {
  it('normalizes a phone JID with a device suffix to E.164', () => {
    expect(extractPhoneNumberFromBaileysIdentity('628123456789:17@s.whatsapp.net')).toBe('+628123456789');
  });

  it('accepts a raw phone number exposed by Baileys', () => {
    expect(extractPhoneNumberFromBaileysIdentity('628123456789')).toBe('+628123456789');
  });

  it('does not infer a phone number from a LID', () => {
    expect(extractPhoneNumberFromBaileysIdentity('123456789@lid')).toBeUndefined();
  });

  it('rejects malformed phone identities', () => {
    expect(extractPhoneNumberFromBaileysIdentity('not-a-number@s.whatsapp.net')).toBeUndefined();
  });
});
