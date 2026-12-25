export type WhatsAppIdentifierType = "jid" | "lid";
export type WhatsAppParticipantType = "individual" | "group";

/**
 * Provider identity is kept exactly as received and scoped by its identifier
 * type. A phone number is an optional alias, never the canonical key.
 */
export interface WhatsAppIdentity {
  readonly provider: "whatsapp";
  readonly providerIdentifier: string;
  readonly identifierType: WhatsAppIdentifierType;
  readonly participantType: WhatsAppParticipantType;
  readonly phoneNumberAlias?: string;
}

/**
 * This value is transient input for the active operation.
 * It must not be persisted in PostgreSQL, queue payloads, logs, or traces.
 */
export interface TransientInboundText {
  readonly providerMessageId: string;
  readonly sender: WhatsAppIdentity;
  readonly receivedAt: string;
  readonly text: string;
}

export interface SendTextCommand {
  readonly recipient: WhatsAppIdentity;
  readonly text: string;
}

export interface SendTextResult {
  readonly providerMessageId?: string;
  readonly acceptedAt: string;
}

export interface WhatsAppTransportPort {
  start(): Promise<void>;
  stop(): Promise<void>;
  subscribeToInboundText(
    handler: (message: TransientInboundText) => Promise<void>
  ): () => void;
  sendText(command: SendTextCommand): Promise<SendTextResult>;
}
