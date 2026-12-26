import makeWASocket, {
  downloadMediaMessage,
  type AuthenticationState,
  type proto,
  type WAMessage,
} from '@whiskeysockets/baileys';

import type { ProviderIdentity } from '@bot-cloud/contracts';

export interface InboundWhatsAppMessage {
  readonly providerMessageId: string;
  readonly sender: ProviderIdentity;
  readonly content: proto.IMessage;
  readonly receivedAt: Date;
  readonly downloadImage?: () => Promise<Buffer>;
}

export interface WhatsAppButton {
  readonly id: string;
  readonly label: string;
}

export interface BaileysTransportCallbacks {
  readonly onQr?: (qr: string) => void;
  readonly onConnection?: (state: 'connecting' | 'open' | 'close') => void;
  readonly onInboundMessage: (message: InboundWhatsAppMessage) => Promise<void>;
  readonly onCredentialsUpdated?: () => Promise<void>;
}

export interface BaileysTransport {
  sendText(to: string, text: string): Promise<void>;
  sendButtons(to: string, text: string, buttons: readonly WhatsAppButton[]): Promise<void>;
  sendImage(to: string, image: Buffer, mimeType: string, caption?: string): Promise<void>;
  sendDocument(to: string, document: Buffer, fileName: string, mimeType: string, caption?: string): Promise<void>;
  close(): void;
}

/**
 * Starts a Baileys socket with an auth state supplied by the caller.
 * Auth loading and persistence remain outside this transport adapter.
 */
export function startBaileysTransport(
  auth: AuthenticationState,
  callbacks: BaileysTransportCallbacks,
): BaileysTransport {
  const socket = makeWASocket({
    auth,
    syncFullHistory: false,
    markOnlineOnConnect: false,
  });

  socket.ev.on('connection.update', (update) => {
    if (update.qr) callbacks.onQr?.(update.qr);
    if (update.connection) callbacks.onConnection?.(update.connection);
  });

  socket.ev.on('creds.update', () => {
    void callbacks.onCredentialsUpdated?.().catch(() => {
      // Credential persistence errors must not expose auth material.
    });
  });

  socket.ev.on('messages.upsert', (event) => {
    if (event.type !== 'notify') return;

    for (const message of event.messages) {
      if (message.key.fromMe || !message.message) continue;

      const jid = message.key.participant ?? message.key.remoteJid;
      const providerMessageId = message.key.id;
      if (!jid || !providerMessageId) continue;

      const inbound: InboundWhatsAppMessage = {
        providerMessageId,
        sender: {
          provider: 'baileys',
          kind: jid.endsWith('@lid') ? 'lid' : 'jid',
          value: jid,
        },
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
    sendText: async (to, text) => {
      await socket.sendMessage(to, { text });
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
