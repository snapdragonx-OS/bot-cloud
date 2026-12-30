import type { InboundWhatsAppMessage } from '../transport/baileys.transport.js';
import { isFreshInboundEvent } from './inbound-freshness.js';

export interface MasterInboundHandlerOptions {
  readonly expectedSocketGeneration: number;
  readonly isProcessReady: () => boolean;
  readonly isBotReady: () => boolean;
  readonly getProcessReadyBoundaryMs: () => number | undefined;
  readonly getBotReadyBoundaryMs: () => number | undefined;
  readonly onAccepted: (message: InboundWhatsAppMessage) => Promise<void>;
  readonly onDiagnostic?: (event: string, details: Readonly<Record<string, string | number | boolean | null>>) => void;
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

    const generationMatches = message.socketGeneration === options.expectedSocketGeneration;
    const processReady = options.isProcessReady();
    const botReady = options.isBotReady();
    const fresh = isFreshInboundEvent(message.providerTimestampMs, effectiveBoundaryMs);
    if (!generationMatches || !processReady || !botReady || !fresh) {
      options.onDiagnostic?.('master_inbound_rejected_by_gate', {
        generationMatches,
        processReady,
        botReady,
        fresh,
        hasProviderTimestamp: message.providerTimestampMs !== undefined,
      });
      return;
    }

    options.onDiagnostic?.('master_inbound_accepted_by_gate', {
      isGroup: message.isGroup,
      senderKind: message.sender.kind,
    });
    return options.onAccepted(message);
  };
}
