import makeWASocket, {
  type AuthenticationCreds,
  type AuthenticationState,
  type proto,
} from '@whiskeysockets/baileys';

import type { ProviderIdentity } from '@bot-cloud/contracts';

export interface InboundWhatsAppMessage {
  readonly providerMessageId: string;
  readonly sender: ProviderIdentity;
  readonly content: proto.IMessage;
  readonly receivedAt: Date;
}

export interface BaileysTransportCallbacks {
  readonly onQr?: (qr: string) => void;
  readonly onConnection?: (state: 'connecting' | 'open' | 'close') => void;
  readonly onInboundMessage: (message: InboundWhatsAppMessage) => Promise<void>;
  readonly onCredentialsUpdated?: (credentials: Partial<AuthenticationCreds>) => Promise<void>;
}

export interface BaileysTransport {
  close(): void;
}

/**
 * Starts a Baileys socket with an auth state supplied by the caller.
 *
 * This module deliberately does not load, save, or serialize auth state.
 * A production auth-state provider must implement the approved encryption and
 * access-control boundary before this transport is connected to a real account.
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

  socket.ev.on('creds.update', (credentials) => {
    const persistCredentials = callbacks.onCredentialsUpdated;
    if (!persistCredentials) return;

    void persistCredentials(credentials).catch(() => {
      // Credential persistence failures must be handled by the injected secure store.
    });
  });

  socket.ev.on('messages.upsert', (event) => {
    if (event.type !== 'notify') return;

    for (const message of event.messages) {
      if (message.key.fromMe || !message.message) continue;

      const jid = message.key.participant ?? message.key.remoteJid;
      const providerMessageId = message.key.id;
      if (!jid || !providerMessageId) continue;

      const identityKind = jid.endsWith('@lid') ? 'lid' : 'jid';
      const inbound: InboundWhatsAppMessage = {
        providerMessageId,
        sender: {
          provider: 'baileys',
          kind: identityKind,
          value: jid,
        },
        content: message.message,
        receivedAt: new Date(),
      };

      // The provider payload is passed directly to the in-memory handler.
      // Do not enqueue, persist, or log this object.
      void callbacks.onInboundMessage(inbound).catch(() => {
        // Intentionally omit provider payload and message content from errors.
      });
    }
  });

  return {
    close(): void {
      socket.end(undefined);
    },
  };
}
