export type BotCloudRole = 'OWNER' | 'USER';

export type SupportedLocale = 'id' | 'en';

export type ProviderIdentityKind = 'jid' | 'lid';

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
