import type { proto } from '@whiskeysockets/baileys';
import type { WhatsAppInboundPipeline } from '@bot-cloud/server-core';

import type { InboundWhatsAppMessage } from '../transport/baileys.transport.js';

/**
 * Bridges Baileys notify events into the in-memory application pipeline.
 * State lookup and dispatch remain injected by the application composition root.
 */
export function createBaileysInboundHandler(
  pipeline: WhatsAppInboundPipeline<proto.IMessage>,
): (message: InboundWhatsAppMessage) => Promise<void> {
  return async (message) => {
    await pipeline.handle(message);
  };
}
