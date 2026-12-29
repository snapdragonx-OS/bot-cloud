import type { InboundWhatsAppMessage } from './baileys.transport.js';
import { isFreshInboundEvent } from './inbound-freshness.js';

export interface MasterInboundHandlerOptions {
  readonly expectedSocketGeneration: number;
  readonly isProcessReady: () => boolean;
  readonly isBotReady: () => boolean;
  readonly getProcessReadyBoundaryMs: () => number | undefined;
  readonly getBotReadyBoundaryMs: () => number | undefined;
  readonly onAccepted: (message: InboundWhatsAppMessage) => Promise<void>;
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

    if (
      message.socketGeneration !== options.expectedSocketGeneration ||
      !options.isProcessReady() ||
      !options.isBotReady() ||
      !isFreshInboundEvent(message.providerTimestampMs, effectiveBoundaryMs)
    ) {
      throw new Error(
        'Master Bot inbound event is stale, belongs to an inactive socket, or was received before READY; message rejected.',
      );
    }

    return options.onAccepted(message);
  };
}
