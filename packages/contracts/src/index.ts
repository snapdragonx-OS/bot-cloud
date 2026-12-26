import { z } from 'zod';

export type BotCloudRole = 'OWNER' | 'USER';
export type SupportedLocale = 'id' | 'en';
export type ProviderIdentityKind = 'jid' | 'lid';
export const botOptionSchema = z.enum(['BOT_PRIVATE', 'BOT_GRUP', 'OWN_BOT']);
export type BotOption = z.infer<typeof botOptionSchema>;

export interface ProviderIdentity {
  readonly provider: 'baileys';
  readonly kind: ProviderIdentityKind;
  readonly value: string;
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
