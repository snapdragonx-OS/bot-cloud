import makeWASocket, {
  DisconnectReason,
  downloadMediaMessage,
  type AuthenticationState,
  type proto,
  type WAMessage,
} from '@whiskeysockets/baileys';

import type {
  BotOutboundSender,
  GroupMetadataProvider,
  GroupParticipant,
  ProviderIdentity,
} from '@bot-cloud/contracts';

export interface InboundWhatsAppMessage {
  readonly botId: string;
  readonly providerMessageId: string;
  readonly chatJid: string;
  readonly isGroup: boolean;
  readonly sender: ProviderIdentity;
  readonly participantIdentity?: ProviderIdentity;
  readonly content: proto.IMessage;
  readonly receivedAt: Date;
  readonly downloadImage?: () => Promise<Buffer>;
}

export function toProviderIdentity(jid: string): ProviderIdentity {
  return {
    provider: 'baileys',
    kind: jid.endsWith('@lid') ? 'lid' : 'jid',
    value: jid,
  };
}

export function extractInboundIdentity(
  botId: string,
  key: { readonly remoteJid?: string | null; readonly participant?: string | null },
): {
  readonly botId: string;
  readonly chatJid: string;
  readonly isGroup: boolean;
  readonly sender: ProviderIdentity;
  readonly participantIdentity?: ProviderIdentity;
} | null {
  const chatJid = key.remoteJid;
  if (!chatJid) return null;

  const isGroup = chatJid.endsWith('@g.us');
  const actorJid = isGroup ? key.participant : chatJid;
  if (!actorJid) return null;

  const sender = toProviderIdentity(actorJid);
  return {
    botId,
    chatJid,
    isGroup,
    sender,
    ...(isGroup ? { participantIdentity: sender } : {}),
  };
}

export interface BaileysTransportCallbacks {
  readonly onQr?: (qr: string) => void;
  readonly onConnection?: (
    state: 'connecting' | 'open' | 'close' | 'auth_failed',
    identity?: ProviderIdentity,
  ) => void | Promise<void>;
  readonly onInboundMessage: (message: InboundWhatsAppMessage) => Promise<void>;
  readonly onCredentialsUpdated?: () => Promise<void>;
  readonly onCredentialsPersistenceError?: () => void;
}

export interface BaileysTransport extends BotOutboundSender, GroupMetadataProvider {
  requestPairingCode(phoneNumber: string): Promise<string>;
  close(): void;
}

/**
 * Starts a Baileys socket with an auth state supplied by the caller.
 * Auth loading and persistence remain outside this transport adapter.
 */
export function startBaileysTransport(
  auth: AuthenticationState,
  callbacks: BaileysTransportCallbacks,
  botId = 'master-bot',
): BaileysTransport {
  const socket = makeWASocket({
    auth,
    syncFullHistory: false,
    markOnlineOnConnect: false,
  });

  socket.ev.on('connection.update', (update) => {
    if (update.qr) callbacks.onQr?.(update.qr);
    if (update.connection) {
      const identity = update.connection === 'open' && socket.user?.id ? toProviderIdentity(socket.user.id) : undefined;
      const reason =
        update.lastDisconnect?.error && 'output' in update.lastDisconnect.error
          ? (update.lastDisconnect.error as { output?: { statusCode?: number } }).output?.statusCode
          : undefined;
      void callbacks.onConnection?.(
        reason === DisconnectReason.loggedOut || reason === DisconnectReason.badSession
          ? 'auth_failed'
          : update.connection,
        identity,
      );
    }
  });

  socket.ev.on('creds.update', () => {
    void callbacks.onCredentialsUpdated?.().catch(() => {
      // Jangan teruskan material credential; laporkan hanya sinyal operasional.
      callbacks.onCredentialsPersistenceError?.();
    });
  });

  socket.ev.on('messages.upsert', (event) => {
    if (event.type !== 'notify') return;

    for (const message of event.messages) {
      if (message.key.fromMe || !message.message) continue;

      const providerMessageId = message.key.id;
      const identity = extractInboundIdentity(botId, message.key);
      if (!identity || !providerMessageId) continue;

      const inbound: InboundWhatsAppMessage = {
        ...identity,
        providerMessageId,
        content: message.message,
        receivedAt: new Date(),
        downloadImage: async () => {
          if (!message.message?.imageMessage) throw new Error('Inbound message does not contain an image.');
          return Buffer.from(await downloadMediaMessage(message as WAMessage, 'buffer', {}));
        },
      };

      void callbacks.onInboundMessage(inbound).catch(() => {
        // Do not log or persist provider payloads or message content.
      });
    }
  });

  return {
    botId,
    requestPairingCode: async (phoneNumber: string) => {
      const normalized = phoneNumber.replace(/\D/g, '');
      return socket.requestPairingCode(normalized);
    },
    sendText: async (to, text) => {
      await socket.sendMessage(to, { text });
    },
    getGroupParticipants: async (targetBotId, groupJid): Promise<readonly GroupParticipant[]> => {
      if (targetBotId !== botId) {
        throw new Error(`Cross-bot metadata mismatch: expected "${botId}", got "${targetBotId}".`);
      }
      const metadata = await socket.groupMetadata(groupJid);
      return metadata.participants.map((p) => ({
        identity: toProviderIdentity(p.id),
        isAdmin: p.admin === 'admin' || p.admin === 'superadmin',
      }));
    },
    sendButtons: async (to, text, buttons) => {
      const payload = {
        text,
        footer: 'BOT CLOUD',
        buttons: buttons.map((button) => ({
          buttonId: button.id,
          buttonText: { displayText: button.label },
          type: 1,
        })),
        headerType: 1,
      };
      await socket.sendMessage(to, payload as never);
    },
    sendImage: async (to, image, mimeType, caption) => {
      await socket.sendMessage(to, { image, mimetype: mimeType, ...(caption ? { caption } : {}) });
    },
    sendDocument: async (to, document, fileName, mimeType, caption) => {
      await socket.sendMessage(to, {
        document,
        fileName,
        mimetype: mimeType,
        ...(caption ? { caption } : {}),
      });
    },
    close: () => socket.end(undefined),
  };
}
