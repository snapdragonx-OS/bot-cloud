import { z } from 'zod';

export type BotCloudRole = 'OWNER' | 'USER';
export type BotKind = 'MASTER_BOT' | 'OWN_BOT';
export type GroupRole = 'ADMIN' | 'MEMBER';
export type GroupFeatureAccessPolicy = 'OWNER_ONLY' | 'ADMIN_ONLY' | 'ALL_MEMBERS';
export type GroupMessagingMode = 'OPEN' | 'CLOSED';
export type SupportedLocale = 'id' | 'en';
export type ProviderIdentityKind = 'jid' | 'lid';
export const botOptionSchema = z.enum(['BOT_PRIVATE', 'BOT_GRUP', 'OWN_BOT']);
export type BotOption = z.infer<typeof botOptionSchema>;

export interface ProviderIdentity {
  readonly provider: 'baileys';
  readonly kind: ProviderIdentityKind;
  readonly value: string;
}

export interface WhatsAppButton {
  readonly id: string;
  readonly label: string;
}

export interface WhatsAppListRow {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
}

export interface WhatsAppListSection {
  readonly title: string;
  readonly rows: readonly WhatsAppListRow[];
}

export interface WhatsAppList {
  readonly buttonText: string;
  readonly sections: readonly WhatsAppListSection[];
}

export interface BotOutboundSender {
  readonly botId: string;
  sendText(to: string, text: string): Promise<void>;
  sendButtons(to: string, text: string, buttons: readonly WhatsAppButton[]): Promise<void>;
  sendList(to: string, text: string, list: WhatsAppList): Promise<void>;
  sendImage(to: string, image: Buffer, mimeType: string, caption?: string): Promise<void>;
  sendDocument(to: string, document: Buffer, fileName: string, mimeType: string, caption?: string): Promise<void>;
}

export interface GroupParticipant {
  readonly identity: ProviderIdentity;
  readonly isAdmin: boolean;
}

export interface GroupMetadataProvider {
  getGroupParticipants(botId: string, groupJid: string): Promise<readonly GroupParticipant[]>;
}

export interface GroupInfo {
  readonly groupJid: string;
  readonly subject: string;
  readonly description?: string;
  readonly memberCount: number;
  readonly adminCount: number;
}

export interface GroupMessageKey {
  readonly remoteJid: string;
  readonly id: string;
  readonly participant?: string;
  readonly fromMe?: boolean;
}

export interface GroupMentionMedia {
  readonly kind: 'image' | 'video' | 'document';
  readonly data: Buffer;
  readonly mimeType: string;
  readonly fileName?: string;
}

export interface GroupAdministration {
  setGroupMessagingMode(groupJid: string, mode: GroupMessagingMode): Promise<void>;
  leaveGroup?(groupJid: string): Promise<void>;
  getGroupInfo?(groupJid: string): Promise<GroupInfo>;
  setGroupSubject?(groupJid: string, subject: string): Promise<void>;
  setGroupDescription?(groupJid: string, description: string): Promise<void>;
  promoteParticipant?(groupJid: string, participantJid: string): Promise<void>;
  demoteParticipant?(groupJid: string, participantJid: string): Promise<void>;
  removeParticipant?(groupJid: string, participantJid: string): Promise<void>;
  deleteGroupMessage?(groupJid: string, key: GroupMessageKey): Promise<void>;
  sendGroupMentionMessage?(
    groupJid: string,
    text: string,
    mentions: readonly string[],
    media?: GroupMentionMedia,
  ): Promise<void>;
}

export interface HealthStatus {
  readonly status: 'ok';
  readonly service: string;
  readonly timestamp: string;
}

export const metadataJobSchema = z.strictObject({
  kind: z.enum(['identity-sync', 'connection-health', 'maintenance']),
  accountId: z.string().uuid(),
  correlationId: z.string().uuid(),
  requestedAt: z.string().datetime(),
});

export type MetadataJob = z.infer<typeof metadataJobSchema>;

export function parseMetadataJob(input: unknown): MetadataJob {
  return metadataJobSchema.parse(input);
}

export const retentionCleanupJobSchema = z.strictObject({
  scheduleId: z.literal('retention-cleanup-hourly'),
});

export type RetentionCleanupJob = z.infer<typeof retentionCleanupJobSchema>;
