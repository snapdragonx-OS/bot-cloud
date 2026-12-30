import type { BaileysTransport } from './baileys.transport.js';

/**
 * Holds isolated BaileysTransport instances keyed by botId.
 * Stopping or starting one bot never affects any other bot's socket.
 */
export class BotTransportRegistry {
  private readonly transports = new Map<string, BaileysTransport>();

  register(botId: string, transport: BaileysTransport): void {
    if (transport.botId !== botId) {
      throw new Error(`Cross-bot transport mismatch: expected "${botId}", got "${transport.botId}".`);
    }
    if (this.transports.has(botId)) {
      throw new Error(`Transport for bot "${botId}" is already registered.`);
    }
    this.transports.set(botId, transport);
  }

  get(botId: string): BaileysTransport | undefined {
    return this.transports.get(botId);
  }

  listBotIds(): readonly string[] {
    return [...this.transports.keys()];
  }

  stop(botId: string): void {
    const transport = this.transports.get(botId);
    if (!transport) return;
    // Keep the transport registered until close succeeds. If close fails,
    // callers must be able to retry disposal and must not report revocation complete.
    transport.close();
    this.transports.delete(botId);
  }

  stopAll(): void {
    const failures: unknown[] = [];
    for (const botId of [...this.transports.keys()]) {
      try {
        this.stop(botId);
      } catch (error) {
        failures.push(error);
      }
    }
    if (failures.length > 0) {
      throw new AggregateError(failures, 'Failed to close one or more bot transports.');
    }
  }
}
