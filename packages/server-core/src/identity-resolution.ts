import type { BotCloudRole, ProviderIdentity, SupportedLocale } from '@bot-cloud/contracts';

import { resolveSenderRole } from './index.js';

export interface PersistentUserAccount {
  readonly id: string;
  readonly role: BotCloudRole;
  readonly locale?: SupportedLocale;
  readonly enrolledAt?: Date;
}

export interface UserIdentityRepository {
  findByIdentity(identity: ProviderIdentity): Promise<PersistentUserAccount | undefined>;
}

export interface ResolvedIdentity {
  readonly role: BotCloudRole;
  readonly userAccountId?: string;
  readonly savedLocale?: SupportedLocale;
  readonly isAlreadyEnrolled: boolean;
}

/**
 * Resolves JID/LID provider identities against persistent user_identities
 * and registered OWNER identities.
 */
export class IdentityResolutionService {
  constructor(private readonly repository: UserIdentityRepository) {}

  async resolve(
    identity: ProviderIdentity,
    registeredOwnerIdentities: readonly ProviderIdentity[],
  ): Promise<ResolvedIdentity> {
    const { role } = resolveSenderRole(identity, registeredOwnerIdentities);
    const account = await this.repository.findByIdentity(identity);

    return {
      role,
      ...(account ? { userAccountId: account.id } : {}),
      ...(account?.locale ? { savedLocale: account.locale } : {}),
      isAlreadyEnrolled: Boolean(account?.enrolledAt),
    };
  }
}
