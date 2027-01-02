import { randomUUID } from 'node:crypto';

/** Prevent internal WhatsApp participant identifiers from leaking into user-facing replies. */
export function sanitizeWhatsAppReplyText(value: string): string {
  return value
    .replace(/\b\d+(?::\d+)?@(s\.whatsapp\.net|lid)\b/gi, 'anggota grup')
    .replace(/\b\d+@c\.us\b/gi, 'anggota grup');
}

import { AsyncLocalStorage } from 'node:async_hooks';
import pino from 'pino';
import makeWASocket, {
  DisconnectReason,
  downloadContentFromMessage,
  WAMessageStatus,
  jidNormalizedUser,
  generateWAMessageFromContent,
  proto,
  type AuthenticationState,
  type WAMessage,
} from '@whiskeysockets/baileys';

import type {
  BotOutboundSender,
  GroupAdministration,
  GroupMetadataProvider,
  GroupParticipant,
  GroupMessagingMode,
  ProviderIdentity,
  WhatsAppList,
} from '@bot-cloud/contracts';
import {
  DEFAULT_IMAGE_MAX_FILE_BYTES,
  MAX_AI_AUDIO_BYTES,
  MAX_AI_VIDEO_BYTES,
  MAX_AI_DOCUMENT_BYTES,
} from '@bot-cloud/server-core';

export async function collectMediaWithinLimit(
  stream: AsyncIterable<Uint8Array> & { destroy?: (error?: Error) => unknown },
  maxBytes = DEFAULT_IMAGE_MAX_FILE_BYTES,
  signal?: AbortSignal,
  mediaKind: 'image' | 'video' | 'audio' | 'document' = 'image',
): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  const abort = () =>
    stream.destroy?.(signal?.reason instanceof Error ? signal.reason : new Error('Media download aborted.'));
  if (signal?.aborted) abort();
  signal?.addEventListener('abort', abort, { once: true });

  try {
    for await (const chunk of stream) {
      const buffer = Buffer.from(chunk);
      totalBytes += buffer.length;
      if (totalBytes > maxBytes) {
        stream.destroy?.(new Error(`Inbound ${mediaKind} exceeds the maximum allowed size.`));
        throw new Error(`Inbound ${mediaKind} exceeds the maximum allowed size.`);
      }
      chunks.push(buffer);
    }
    if (signal?.aborted) throw signal.reason ?? new Error('Media download aborted.');
    return Buffer.concat(chunks, totalBytes);
  } finally {
    signal?.removeEventListener('abort', abort);
  }
}

export interface InboundWhatsAppMessage {
  readonly botId: string;
  /** Socket generation that emitted this event; required by OWN BOT readiness checks. */
  readonly socketGeneration?: number;
  readonly providerMessageId: string;
  readonly chatJid: string;
  readonly isGroup: boolean;
  readonly sender: ProviderIdentity;
  readonly participantIdentity?: ProviderIdentity;
  readonly content: proto.IMessage;
  /** Phone-number identities resolved from WhatsApp LID mentions by the active socket. */
  readonly resolvedMentionedJids?: readonly string[];
  /** Original provider envelope retained as the reply target across asynchronous processing. */
  readonly quotedMessage: WAMessage;
  /** Unix timestamp in milliseconds supplied by the WhatsApp message envelope. */
  readonly providerTimestampMs?: number;
  readonly receivedAt: Date;
  readonly downloadImage?: () => Promise<Buffer>;
  readonly imageMimeType?: string;
  readonly downloadVideo?: (signal?: AbortSignal) => Promise<Buffer>;
  readonly videoMimeType?: string;
  readonly downloadAudio?: (signal?: AbortSignal) => Promise<Buffer>;
  readonly audioMimeType?: string;
  readonly downloadDocument?: (signal?: AbortSignal) => Promise<Buffer>;
  readonly documentMimeType?: string;
  readonly documentFileName?: string;
}

function unwrapWhatsAppMessageContent(content: proto.IMessage | null | undefined): proto.IMessage | undefined {
  let current = content ?? undefined;
  // WhatsApp may wrap quoted media in ephemeral, view-once, edited, or
  // document-with-caption envelopes. Unwrap a bounded number of layers before
  // looking for the actual image/video/audio/document payload.
  for (let depth = 0; current && depth < 6; depth += 1) {
    const wrapped =
      current.ephemeralMessage?.message ??
      current.viewOnceMessage?.message ??
      current.viewOnceMessageV2?.message ??
      current.viewOnceMessageV2Extension?.message ??
      current.documentWithCaptionMessage?.message ??
      current.editedMessage?.message ??
      current.deviceSentMessage?.message;
    if (!wrapped) return current;
    current = wrapped;
  }
  return current;
}

/**
 * Baileys uses `notify` for online deliveries and `append` for messages that
 * waited while offline. A requestId marks a phone-resend event, not a new
 * independently received message. Both cases fail closed for inbound execution.
 */
export function isEligibleBaileysUpsert(type: string, requestId?: string): boolean {
  return type === 'notify' && requestId === undefined;
}

/** Convert Baileys' provider message timestamp (Unix seconds) to milliseconds. */
export function toProviderTimestampMs(value: unknown): number | undefined {
  const seconds = Number(value);
  if (!Number.isSafeInteger(seconds) || seconds <= 0) return undefined;
  return seconds * 1_000;
}

export function toProviderIdentity(jid: string): ProviderIdentity {
  return {
    provider: 'baileys',
    kind: jid.endsWith('@lid') ? 'lid' : 'jid',
    value: jid,
  };
}

/** Returns a verified phone number only when Baileys exposes a phone JID or raw number. */
export function extractPhoneNumberFromBaileysIdentity(value?: string | null): string | undefined {
  if (!value) return undefined;
  const separator = value.indexOf('@');
  if (separator >= 0) {
    if (value.slice(separator + 1) !== 's.whatsapp.net') return undefined;
    const localPart = value.slice(0, separator).split(':')[0] ?? '';
    const digits = localPart.replace(/\D/g, '');
    return /^\d{8,15}$/.test(digits) ? `+${digits}` : undefined;
  }
  const digits = value.replace(/\D/g, '');
  return /^\d{8,15}$/.test(digits) ? `+${digits}` : undefined;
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

export type OutboundReceiptStatus = 'SERVER_ACK' | 'DELIVERED' | 'READ' | 'PLAYED' | 'FAILED';
export type OutboundReceiptMessageType = 'TEXT' | 'BUTTONS' | 'LIST' | 'IMAGE' | 'DOCUMENT';

export interface OutboundAttemptStarted {
  readonly attemptId: string;
  readonly botId: string;
  readonly recipient: string;
  readonly messageType: OutboundReceiptMessageType;
}

export interface OutboundAttemptUpdated {
  readonly attemptId: string;
  readonly providerMessageId?: string;
  readonly outcomeAt?: Date;
  readonly failureCode?: string;
  readonly failureReason?: string;
}

export interface OutboundProviderStatus {
  readonly botId: string;
  readonly providerMessageId: string;
  readonly status: OutboundReceiptStatus;
  readonly failureCode?: string;
}

export interface BaileysTransportCallbacks {
  readonly onQr?: (qr: string) => void;
  readonly onConnection?: (
    state: 'connecting' | 'open' | 'close' | 'auth_failed',
    identity?: ProviderIdentity,
    phoneNumber?: string,
  ) => void | Promise<void>;
  readonly onInboundMessage: (message: InboundWhatsAppMessage) => Promise<void>;
  readonly onInboundDiagnostic?: (diagnostic: {
    readonly stage: 'baileys_message';
    readonly outcome: 'dropped';
    readonly reason: 'identity_missing' | 'provider_message_id_missing';
  }) => void;
  readonly onInboundProcessingError?: (failure: { readonly botId: string; readonly error: unknown }) => void;
  /** Called when an asynchronous connection lifecycle callback rejects. */
  readonly onConnectionProcessingError?: (error: unknown) => void;
  readonly onCredentialsUpdated?: () => Promise<void>;
  readonly onCredentialsPersistencePending?: () => void;
  readonly onCredentialsPersisted?: () => void;
  readonly onCredentialsPersistenceError?: (error: unknown) => void;
  readonly onOutboundAttemptStarted?: (attempt: OutboundAttemptStarted) => Promise<void>;
  readonly onOutboundAttemptUpdated?: (update: OutboundAttemptUpdated) => Promise<void>;
  readonly onOutboundProviderStatus?: (status: OutboundProviderStatus, isReplay?: boolean) => Promise<void>;
  readonly onOutboundReceiptProcessingError?: (error: unknown) => void;
}

export function extractNativeFlowResponseId(message: proto.IMessage): string | undefined {
  const paramsJson = message.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson;
  if (!paramsJson) return undefined;
  try {
    const params = JSON.parse(paramsJson) as { id?: unknown; selectedRowId?: unknown; selectedRowID?: unknown };
    const selected = params.id ?? params.selectedRowId ?? params.selectedRowID;
    return typeof selected === 'string' && selected.trim() ? selected.trim() : undefined;
  } catch {
    return undefined;
  }
}

export interface BaileysTransport extends BotOutboundSender, GroupMetadataProvider, GroupAdministration {
  requestPairingCode(phoneNumber: string): Promise<string>;
  getGroupInviteInfo(
    code: string,
  ): Promise<{ readonly id?: string; readonly subject?: string; readonly joinApprovalMode?: boolean }>;
  acceptGroupInvite(code: string): Promise<string | undefined>;
  sendCopyCode(to: string, text: string, buttonText: string, copyCode: string): Promise<void>;
  runWithQuotedMessage<T>(message: WAMessage, operation: () => Promise<T>): Promise<T>;
  close(): void;
  /** Requests socket shutdown and resolves after the provider reports the close transition. */
  closeAndWait(): Promise<void>;
}

/**
 * Starts a Baileys socket with an auth state supplied by the caller.
 * Auth loading and persistence remain outside this transport adapter.
 */
export function startBaileysTransport(
  auth: AuthenticationState,
  callbacks: BaileysTransportCallbacks,
  botId = 'master-bot',
  socketGeneration?: number,
  socketFactory: typeof makeWASocket = makeWASocket,
  mediaDownloader: typeof downloadContentFromMessage = downloadContentFromMessage,
): BaileysTransport {
  const socket = socketFactory({
    auth,
    logger: pino({ level: 'silent' }),
    syncFullHistory: false,
    markOnlineOnConnect: false,
  });

  const replyContext = new AsyncLocalStorage<WAMessage>();
  const requireQuotedMessage = (recipient: string): WAMessage => {
    const quoted = replyContext.getStore();
    if (!quoted) throw new Error('Outbound WhatsApp messages must quote the inbound message that triggered them.');
    if (quoted.key.remoteJid !== recipient) {
      throw new Error('Quoted inbound message chat does not match the outbound recipient.');
    }
    return quoted;
  };
  const trackedOutbound = new Map<string, string>();
  const earlyOutboundStatuses = new Map<string, Map<OutboundReceiptStatus, OutboundProviderStatus>>();
  // Baileys may report the same message state through both messages.update and
  // message-receipt.update. The receipt model is message-level, so persist each
  // status transition once per bot/message while preserving distinct transitions.
  const reportedOutboundStatuses = new Map<string, Set<OutboundReceiptStatus>>();
  const outboundKey = (messageId: string): string => `${botId}:${messageId}`;
  const reportReceiptError = (error: unknown): void => callbacks.onOutboundReceiptProcessingError?.(error);
  const persistProviderStatus = (status: OutboundProviderStatus, isReplay = false): void => {
    void callbacks.onOutboundProviderStatus?.(status, isReplay).catch(reportReceiptError);
  };
  const rememberProviderStatus = (status: OutboundProviderStatus): void => {
    const key = outboundKey(status.providerMessageId);
    let reported = reportedOutboundStatuses.get(key);
    if (!reported) {
      reported = new Set<OutboundReceiptStatus>();
      reportedOutboundStatuses.set(key, reported);
    }
    if (reported.has(status.status)) return;
    reported.add(status.status);

    if (!trackedOutbound.has(key)) {
      // Persist late receipts after restart, and retain them for replay after a
      // newly-started send attaches its provider ID to the durable attempt.
      persistProviderStatus(status);
      let early = earlyOutboundStatuses.get(key);
      if (!early) {
        early = new Map<OutboundReceiptStatus, OutboundProviderStatus>();
        earlyOutboundStatuses.set(key, early);
      }
      early.set(status.status, status);
      if (earlyOutboundStatuses.size > 10_000) {
        const oldest = earlyOutboundStatuses.keys().next().value;
        if (oldest !== undefined) {
          earlyOutboundStatuses.delete(oldest);
          reportedOutboundStatuses.delete(oldest);
        }
      }
      return;
    }
    persistProviderStatus(status);
  };
  const attachProviderMessageId = async (
    attemptId: string,
    providerMessageId: string,
    outcomeAt?: Date,
  ): Promise<void> => {
    const key = outboundKey(providerMessageId);
    trackedOutbound.set(key, attemptId);
    try {
      await callbacks.onOutboundAttemptUpdated?.({
        attemptId,
        providerMessageId,
        ...(outcomeAt ? { outcomeAt } : {}),
      });
    } catch (error) {
      reportReceiptError(error);
    }
    const early = earlyOutboundStatuses.get(key);
    if (early) {
      earlyOutboundStatuses.delete(key);
      // These statuses were already observed before the attempt was attached.
      // Replay them for durable receipt matching without emitting duplicate logs.
      for (const status of early.values()) persistProviderStatus(status, true);
    }
    if (trackedOutbound.size > 10_000) {
      const oldest = trackedOutbound.keys().next().value;
      if (oldest !== undefined) {
        trackedOutbound.delete(oldest);
        reportedOutboundStatuses.delete(oldest);
      }
    }
  };
  const trackOutbound = async <T>(
    to: string,
    messageType: OutboundReceiptMessageType,
    send: () => Promise<T>,
    providerMessageIdHint?: string,
  ): Promise<T> => {
    const attemptId = randomUUID();
    await callbacks.onOutboundAttemptStarted?.({ attemptId, botId, recipient: to, messageType });
    if (providerMessageIdHint) await attachProviderMessageId(attemptId, providerMessageIdHint);
    try {
      const result = await send();
      const providerMessageId =
        providerMessageIdHint ??
        (result && typeof result === 'object' && 'key' in result
          ? (result as { key?: { id?: string } }).key?.id
          : undefined);
      const outcomeAt = new Date();
      if (providerMessageId) {
        await attachProviderMessageId(attemptId, providerMessageId, outcomeAt);
      } else {
        try {
          await callbacks.onOutboundAttemptUpdated?.({ attemptId, outcomeAt });
        } catch (error) {
          reportReceiptError(error);
        }
      }
      return result;
    } catch (error) {
      try {
        const candidate = error as { code?: unknown; statusCode?: unknown; output?: { statusCode?: unknown } };
        const code = [candidate.code, candidate.statusCode, candidate.output?.statusCode].find(
          (value): value is number | string =>
            (typeof value === 'number' && Number.isInteger(value)) ||
            (typeof value === 'string' && /^\d{1,8}$/.test(value)),
        );
        await callbacks.onOutboundAttemptUpdated?.({
          attemptId,
          ...(code !== undefined ? { failureCode: String(code) } : {}),
          failureReason: error instanceof Error ? error.message : 'Unknown error',
        });
      } catch (receiptError) {
        reportReceiptError(receiptError);
      }
      throw error;
    }
  };
  const statusFromBaileys = (status: number | null | undefined): OutboundReceiptStatus | undefined => {
    if (status === WAMessageStatus.SERVER_ACK) return 'SERVER_ACK';
    if (status === WAMessageStatus.DELIVERY_ACK) return 'DELIVERED';
    if (status === WAMessageStatus.READ) return 'READ';
    if (status === WAMessageStatus.PLAYED) return 'PLAYED';
    if (status === WAMessageStatus.ERROR) return 'FAILED';
    return undefined;
  };
  socket.ev.on('messages.update', (updates) => {
    for (const item of updates) {
      const providerMessageId = item.key.id;
      const status = statusFromBaileys(item.update.status);
      if (!providerMessageId || !status) continue;
      const failureCode = item.update.messageStubParameters?.find((value: string) => /^\d{1,8}$/.test(value));
      rememberProviderStatus({
        botId,
        providerMessageId,
        status,
        ...(failureCode ? { failureCode } : {}),
      });
    }
  });
  socket.ev.on('message-receipt.update', (updates) => {
    for (const item of updates) {
      const providerMessageId = item.key.id;
      if (!providerMessageId) continue;
      const receipt = item.receipt;
      const status = receipt.playedTimestamp
        ? 'PLAYED'
        : receipt.readTimestamp
          ? 'READ'
          : receipt.receiptTimestamp
            ? 'DELIVERED'
            : undefined;
      if (!status) continue;
      rememberProviderStatus({ botId, providerMessageId, status });
    }
  });

  let connectionClosed = false;
  let closeRequested = false;
  let resolveConnectionClosed!: () => void;
  const connectionClosedPromise = new Promise<void>((resolve) => {
    resolveConnectionClosed = resolve;
  });
  const requestSocketClose = (): void => {
    if (closeRequested || connectionClosed) return;
    closeRequested = true;
    socket.end(undefined);
  };

  socket.ev.on('connection.update', (update) => {
    if (update.qr) callbacks.onQr?.(update.qr);
    const connection = update.connection;
    if (connection) {
      const identity = connection === 'open' && socket.user?.id ? toProviderIdentity(socket.user.id) : undefined;
      const phoneNumber =
        connection === 'open'
          ? (extractPhoneNumberFromBaileysIdentity(socket.user?.phoneNumber) ??
            extractPhoneNumberFromBaileysIdentity(socket.user?.id))
          : undefined;
      const reason =
        update.lastDisconnect?.error && 'output' in update.lastDisconnect.error
          ? (update.lastDisconnect.error as { output?: { statusCode?: number } }).output?.statusCode
          : undefined;
      if (connection === 'close') connectionClosed = true;
      try {
        // Invoke the lifecycle callback in this event turn. Its synchronous prefix
        // revokes READY before any queued inbound callback can pass the gate.
        const result = callbacks.onConnection?.(
          reason === DisconnectReason.loggedOut || reason === DisconnectReason.badSession ? 'auth_failed' : connection,
          identity,
          phoneNumber,
        );
        void Promise.resolve(result)
          .catch((error: unknown) => {
            callbacks.onConnectionProcessingError?.(error);
          })
          .finally(() => {
            if (connection === 'close') resolveConnectionClosed();
          });
      } catch (error) {
        callbacks.onConnectionProcessingError?.(error);
        if (connection === 'close') resolveConnectionClosed();
      }
    }
  });

  socket.ev.on('creds.update', () => {
    callbacks.onCredentialsPersistencePending?.();
    void Promise.resolve()
      .then(() => callbacks.onCredentialsUpdated?.())
      .then(() => callbacks.onCredentialsPersisted?.())
      .catch((error: unknown) => {
        // Do not keep processing with credentials that were not durably persisted.
        callbacks.onCredentialsPersistenceError?.(error);
        // Revoke READY synchronously before closing the socket; do not process
        // inbound messages while the latest credentials are not durable.
        try {
          const result = callbacks.onConnection?.('close', undefined, undefined);
          void Promise.resolve(result).catch((callbackError: unknown) => {
            callbacks.onConnectionProcessingError?.(callbackError);
          });
        } catch (callbackError) {
          callbacks.onConnectionProcessingError?.(callbackError);
        }
        socket.end(undefined);
      });
  });

  socket.ev.on('messages.upsert', async (event) => {
    const eligible = isEligibleBaileysUpsert(event.type, event.requestId);
    if (!eligible) return;

    for (const message of event.messages) {
      if (message.key.fromMe || !message.message) {
        continue;
      }

      const providerMessageId = message.key.id;
      const identity = extractInboundIdentity(botId, message.key);
      if (!identity || !providerMessageId) {
        callbacks.onInboundDiagnostic?.({
          stage: 'baileys_message',
          outcome: 'dropped',
          reason: !identity ? 'identity_missing' : 'provider_message_id_missing',
        });
        continue;
      }

      const providerTimestampMs = toProviderTimestampMs(message.messageTimestamp);
      const mentionedJids = [
        ...(message.message.extendedTextMessage?.contextInfo?.mentionedJid ?? []),
        ...(message.message.imageMessage?.contextInfo?.mentionedJid ?? []),
        ...(message.message.videoMessage?.contextInfo?.mentionedJid ?? []),
        ...(message.message.audioMessage?.contextInfo?.mentionedJid ?? []),
        ...(message.message.documentMessage?.contextInfo?.mentionedJid ?? []),
      ];
      const resolvedMentionedJids: string[] = [];
      const lidMapping = (
        socket as unknown as {
          signalRepository?: {
            lidMapping?: { getPNForLID?: (lid: string) => Promise<string | undefined> };
          };
        }
      ).signalRepository?.lidMapping;
      if (lidMapping?.getPNForLID) {
        for (const jid of mentionedJids) {
          if (!jid.endsWith('@lid')) continue;
          try {
            const phoneJid = await lidMapping.getPNForLID(jid);
            if (phoneJid) resolvedMentionedJids.push(phoneJid);
          } catch {
            // Keep the original mention and fail closed when Baileys has no LID mapping.
          }
        }
      }
      const currentContent = unwrapWhatsAppMessageContent(message.message) ?? message.message;
      const quotedEnvelope =
        currentContent.extendedTextMessage?.contextInfo?.quotedMessage ??
        currentContent.imageMessage?.contextInfo?.quotedMessage ??
        currentContent.videoMessage?.contextInfo?.quotedMessage ??
        currentContent.audioMessage?.contextInfo?.quotedMessage ??
        currentContent.documentMessage?.contextInfo?.quotedMessage;
      const quotedContent = unwrapWhatsAppMessageContent(quotedEnvelope);
      // A user may mention the bot in a text reply to an earlier media message.
      // In that case the quoted media, not the current text message, is the attachment to analyze.
      const imageMessage = currentContent.imageMessage ?? quotedContent?.imageMessage;
      const videoMessage = currentContent.videoMessage ?? quotedContent?.videoMessage;
      const audioMessage = currentContent.audioMessage ?? quotedContent?.audioMessage;
      const documentMessage = currentContent.documentMessage ?? quotedContent?.documentMessage;
      const inbound: InboundWhatsAppMessage = {
        ...identity,
        providerMessageId,
        content: currentContent,
        ...(resolvedMentionedJids.length ? { resolvedMentionedJids } : {}),
        quotedMessage: message,
        ...(providerTimestampMs !== undefined ? { providerTimestampMs } : {}),
        ...(socketGeneration !== undefined ? { socketGeneration } : {}),
        receivedAt: new Date(),
        ...(imageMessage
          ? {
              downloadImage: async () => {
                const stream = await mediaDownloader(imageMessage, 'image');
                return collectMediaWithinLimit(stream);
              },
              imageMimeType: imageMessage.mimetype ?? 'image/jpeg',
            }
          : {}),
        ...(videoMessage
          ? {
              downloadVideo: async (signal?: AbortSignal) => {
                const stream = await mediaDownloader(videoMessage, 'video');
                return collectMediaWithinLimit(stream, MAX_AI_VIDEO_BYTES, signal, 'video');
              },
              videoMimeType: videoMessage.mimetype ?? 'video/mp4',
            }
          : {}),
        ...(audioMessage
          ? {
              downloadAudio: async (signal?: AbortSignal) => {
                const stream = await mediaDownloader(audioMessage, 'audio');
                return collectMediaWithinLimit(stream, MAX_AI_AUDIO_BYTES, signal, 'audio');
              },
              audioMimeType: audioMessage.mimetype ?? 'audio/ogg',
            }
          : {}),
        ...(documentMessage
          ? {
              downloadDocument: async (signal?: AbortSignal) => {
                const stream = await mediaDownloader(documentMessage, 'document');
                return collectMediaWithinLimit(stream, MAX_AI_DOCUMENT_BYTES, signal, 'document');
              },
              documentMimeType: documentMessage.mimetype ?? 'application/octet-stream',
              ...(documentMessage.fileName ? { documentFileName: documentMessage.fileName } : {}),
            }
          : {}),
      };

      void callbacks.onInboundMessage(inbound).catch((error: unknown) => {
        // Do not log or persist provider payloads or message content. Report only
        // bounded operational metadata so failures are observable without leaking
        // the inbound WhatsApp content.
        callbacks.onInboundProcessingError?.({ botId, error });
      });
    }
  });

  return {
    botId,
    requestPairingCode: async (phoneNumber: string) => {
      const normalized = phoneNumber.replace(/\D/g, '');
      return socket.requestPairingCode(normalized);
    },
    getGroupInviteInfo: async (code: string) => {
      const info = await socket.groupGetInviteInfo(code);
      return {
        ...(info.id ? { id: info.id } : {}),
        ...(info.subject ? { subject: info.subject } : {}),
        ...(typeof info.joinApprovalMode === 'boolean' ? { joinApprovalMode: info.joinApprovalMode } : {}),
      };
    },
    acceptGroupInvite: async (code: string) => socket.groupAcceptInvite(code),
    sendText: async (to, text) => {
      const quoted = requireQuotedMessage(to);
      await trackOutbound(to, 'TEXT', () =>
        socket.sendMessage(to, { text: sanitizeWhatsAppReplyText(text) }, { quoted }),
      );
    },
    runWithQuotedMessage: (message, operation) => replyContext.run(message, operation),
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
    setGroupMessagingMode: async (groupJid: string, mode: GroupMessagingMode) => {
      if (!groupJid.endsWith('@g.us')) throw new Error('A valid WhatsApp group JID is required.');
      const botIdentities = [socket.user?.id, socket.user?.lid, socket.user?.phoneNumber]
        .filter((identity): identity is string => Boolean(identity))
        .map((identity) => jidNormalizedUser(identity));
      if (botIdentities.length === 0) throw new Error('WhatsApp bot identity is not available.');
      const metadata = await socket.groupMetadata(groupJid);
      const botParticipant = metadata.participants.find((participant) =>
        botIdentities.includes(jidNormalizedUser(participant.id)),
      );
      if (!botParticipant || (botParticipant.admin !== 'admin' && botParticipant.admin !== 'superadmin')) {
        throw new Error('Sanz Botz ⚡ must be a WhatsApp group administrator.');
      }
      await socket.groupSettingUpdate(groupJid, mode === 'CLOSED' ? 'announcement' : 'not_announcement');
    },
    leaveGroup: async (groupJid: string) => {
      if (!groupJid.endsWith('@g.us')) throw new Error('A valid WhatsApp group JID is required.');
      await socket.groupLeave(groupJid);
    },
    getGroupInfo: async (groupJid: string) => {
      if (!groupJid.endsWith('@g.us')) throw new Error('A valid WhatsApp group JID is required.');
      const metadata = await socket.groupMetadata(groupJid);
      const adminCount = metadata.participants.filter((p) => p.admin === 'admin' || p.admin === 'superadmin').length;
      return {
        groupJid,
        subject: metadata.subject,
        ...(metadata.desc ? { description: metadata.desc } : {}),
        memberCount: metadata.participants.length,
        adminCount,
      };
    },
    setGroupSubject: async (groupJid: string, subject: string) => {
      if (!groupJid.endsWith('@g.us')) throw new Error('A valid WhatsApp group JID is required.');
      await socket.groupUpdateSubject(groupJid, subject);
    },
    setGroupDescription: async (groupJid: string, description: string) => {
      if (!groupJid.endsWith('@g.us')) throw new Error('A valid WhatsApp group JID is required.');
      await socket.groupUpdateDescription(groupJid, description);
    },
    promoteParticipant: async (groupJid: string, participantJid: string) => {
      if (!groupJid.endsWith('@g.us')) throw new Error('A valid WhatsApp group JID is required.');
      await socket.groupParticipantsUpdate(groupJid, [participantJid], 'promote');
    },
    demoteParticipant: async (groupJid: string, participantJid: string) => {
      if (!groupJid.endsWith('@g.us')) throw new Error('A valid WhatsApp group JID is required.');
      await socket.groupParticipantsUpdate(groupJid, [participantJid], 'demote');
    },
    removeParticipant: async (groupJid: string, participantJid: string) => {
      if (!groupJid.endsWith('@g.us')) throw new Error('A valid WhatsApp group JID is required.');
      await socket.groupParticipantsUpdate(groupJid, [participantJid], 'remove');
    },
    deleteGroupMessage: async (groupJid: string, key) => {
      if (!groupJid.endsWith('@g.us')) throw new Error('A valid WhatsApp group JID is required.');
      await socket.sendMessage(groupJid, { delete: key });
    },
    sendGroupMentionMessage: async (groupJid: string, text: string, mentions: readonly string[], media) => {
      if (!groupJid.endsWith('@g.us')) throw new Error('A valid WhatsApp group JID is required.');
      const quoted = replyContext.getStore();
      const mentionList = [...mentions];
      const safeText = sanitizeWhatsAppReplyText(text);
      const payload =
        media?.kind === 'image'
          ? { image: media.data, caption: safeText, mimetype: media.mimeType, mentions: mentionList }
          : media?.kind === 'video'
            ? { video: media.data, caption: safeText, mimetype: media.mimeType, mentions: mentionList }
            : media?.kind === 'document'
              ? {
                  document: media.data,
                  caption: safeText,
                  mimetype: media.mimeType,
                  fileName: media.fileName ?? 'document',
                  mentions: mentionList,
                }
              : { text: safeText, mentions: mentionList };
      await trackOutbound(groupJid, 'TEXT', () =>
        socket.sendMessage(groupJid, payload, quoted ? { quoted } : undefined),
      );
    },
    sendList: async (to: string, text: string, list: WhatsAppList) => {
      const quoted = requireQuotedMessage(to);
      const rows = list.sections.flatMap((section) => section.rows);
      if (rows.length === 0) throw new Error('WhatsApp interactive list must contain at least one row.');
      if (rows.length > 10) throw new Error('WhatsApp interactive list cannot exceed 10 rows.');
      const buttonParamsJson = JSON.stringify({
        title: sanitizeWhatsAppReplyText(list.buttonText),
        sections: list.sections.map((section) => ({
          title: sanitizeWhatsAppReplyText(section.title),
          rows: section.rows.map((row) => ({
            id: row.id,
            title: sanitizeWhatsAppReplyText(row.title),
            ...(row.description ? { description: sanitizeWhatsAppReplyText(row.description) } : {}),
          })),
        })),
      });
      const content = {
        viewOnceMessage: {
          message: {
            messageContextInfo: {
              deviceListMetadata: {},
              deviceListMetadataVersion: 2,
            },
            interactiveMessage: proto.Message.InteractiveMessage.create({
              body: proto.Message.InteractiveMessage.Body.create({ text: sanitizeWhatsAppReplyText(text) }),
              footer: proto.Message.InteractiveMessage.Footer.create({ text: 'Sanz Botz ⚡' }),
              nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.create({
                buttons: [{ name: 'single_select', buttonParamsJson }],
                messageParamsJson: '{}',
                messageVersion: 1,
              }),
            }),
          },
        },
      };
      const userJid = socket.user?.id;
      if (!userJid) {
        throw new Error('WhatsApp socket identity is not available.');
      }
      const generated = generateWAMessageFromContent(to, content, {
        userJid,
        ...(quoted ? { quoted } : {}),
      });
      if (!generated.message) {
        throw new Error('Failed to generate WhatsApp interactive list message.');
      }
      const messageId = generated.key.id;
      if (!messageId) {
        throw new Error('Failed to generate WhatsApp interactive list message ID.');
      }
      const additionalNodes = [
        {
          tag: 'biz',
          attrs: {},
          content: [
            {
              tag: 'interactive',
              attrs: { type: 'native_flow', v: '1' },
              content: [{ tag: 'native_flow', attrs: { v: '9', name: 'mixed' } }],
            },
          ],
        },
      ];
      await trackOutbound(
        to,
        'LIST',
        () => socket.relayMessage(to, generated.message!, { messageId, additionalNodes }),
        messageId,
      );
    },
    sendCopyCode: async (to: string, text: string, buttonText: string, copyCode: string) => {
      const quoted = requireQuotedMessage(to);
      const userJid = socket.user?.id;
      if (!userJid) {
        throw new Error('WhatsApp socket identity is not available.');
      }
      const content = {
        viewOnceMessage: {
          message: {
            messageContextInfo: {
              deviceListMetadata: {},
              deviceListMetadataVersion: 2,
            },
            interactiveMessage: proto.Message.InteractiveMessage.create({
              body: proto.Message.InteractiveMessage.Body.create({ text: sanitizeWhatsAppReplyText(text) }),
              footer: proto.Message.InteractiveMessage.Footer.create({ text: 'Sanz Botz ⚡' }),
              nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.create({
                buttons: [
                  {
                    name: 'cta_copy',
                    buttonParamsJson: JSON.stringify({
                      display_text: sanitizeWhatsAppReplyText(buttonText),
                      copy_code: copyCode,
                    }),
                  },
                ],
                messageParamsJson: '{}',
                messageVersion: 1,
              }),
            }),
          },
        },
      };
      const generated = generateWAMessageFromContent(to, content, {
        userJid,
        ...(quoted ? { quoted } : {}),
      });
      if (!generated.message || !generated.key.id) {
        throw new Error('Failed to generate WhatsApp copy-code message.');
      }
      const messageId = generated.key.id;
      const additionalNodes = [
        {
          tag: 'biz',
          attrs: {},
          content: [
            {
              tag: 'interactive',
              attrs: { type: 'native_flow', v: '1' },
              content: [{ tag: 'native_flow', attrs: { v: '9', name: 'mixed' } }],
            },
          ],
        },
      ];
      await trackOutbound(
        to,
        'BUTTONS',
        () => socket.relayMessage(to, generated.message!, { messageId, additionalNodes }),
        messageId,
      );
    },
    sendButtons: async (to, text, buttons) => {
      const quoted = requireQuotedMessage(to);
      const payload = {
        text: sanitizeWhatsAppReplyText(text),
        footer: 'Sanz Botz ⚡',
        buttons: buttons.map((button) => ({
          buttonId: button.id,
          buttonText: { displayText: sanitizeWhatsAppReplyText(button.label) },
          type: 1,
        })),
        headerType: 1,
      };
      await trackOutbound(to, 'BUTTONS', () => socket.sendMessage(to, payload as never, { quoted }));
    },
    sendImage: async (to, image, mimeType, caption) => {
      const quoted = requireQuotedMessage(to);
      await trackOutbound(to, 'IMAGE', () =>
        socket.sendMessage(
          to,
          { image, mimetype: mimeType, ...(caption ? { caption: sanitizeWhatsAppReplyText(caption) } : {}) },
          quoted ? { quoted } : undefined,
        ),
      );
    },
    sendDocument: async (to, document, fileName, mimeType, caption) => {
      const quoted = requireQuotedMessage(to);
      await trackOutbound(to, 'DOCUMENT', () =>
        socket.sendMessage(
          to,
          {
            document,
            fileName,
            mimetype: mimeType,
            ...(caption ? { caption: sanitizeWhatsAppReplyText(caption) } : {}),
          },
          quoted ? { quoted } : undefined,
        ),
      );
    },
    close: requestSocketClose,
    closeAndWait: async () => {
      requestSocketClose();
      await connectionClosedPromise;
    },
  };
}
