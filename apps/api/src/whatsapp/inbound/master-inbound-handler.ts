import type { InboundWhatsAppMessage } from '../transport/baileys.transport.js';
import { isFreshInboundEvent } from './inbound-freshness.js';

export interface MasterInboundHandlerOptions {
  readonly expectedSocketGeneration: number;
  readonly isProcessReady: () => boolean;
  readonly isBotReady: () => boolean;
  readonly getProcessReadyBoundaryMs: () => number | undefined;
  readonly getBotReadyBoundaryMs: () => number | undefined;
  readonly onAccepted: (message: InboundWhatsAppMessage) => Promise<void>;
  readonly onRejected?: (reason: string, message: InboundWhatsAppMessage) => void;
}

/**
 * The Master Bot's earliest application boundary. Rejected messages never reach
 * onboarding, identity enrollment, persistence, command handling, or messaging.
 */
export function createMasterInboundHandler(options: MasterInboundHandlerOptions) {
  return async (message: InboundWhatsAppMessage): Promise<void> => {
    const processBoundaryMs = options.getProcessReadyBoundaryMs();
    const botBoundaryMs = options.getBotReadyBoundaryMs();
    const effectiveBoundaryMs =
      processBoundaryMs === undefined || botBoundaryMs === undefined
        ? undefined
        : Math.max(processBoundaryMs, botBoundaryMs);

    const reason =
      message.socketGeneration !== options.expectedSocketGeneration
        ? 'socket_generation_mismatch'
        : !options.isProcessReady()
          ? 'process_not_ready'
          : !options.isBotReady()
            ? 'bot_not_ready'
            : !isFreshInboundEvent(message.providerTimestampMs, effectiveBoundaryMs)
              ? 'message_not_fresh'
              : undefined;
    if (reason) {
      options.onRejected?.(reason, message);
      return;
    }

    return options.onAccepted(message);
  };
}
