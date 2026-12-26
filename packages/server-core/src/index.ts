import type { BotCloudRole, ProviderIdentity } from '@bot-cloud/contracts';

export interface RoleResolution {
  readonly role: BotCloudRole;
  readonly reason: 'registered-owner-identity-match' | 'non-owner-identity';
}

function sameProviderIdentity(left: ProviderIdentity, right: ProviderIdentity): boolean {
  return left.provider === right.provider && left.kind === right.kind && left.value === right.value;
}

/**
 * Resolve roles only from a previously verified provider identity.
 * A phone-number alias alone must never grant OWNER privileges.
 */
export function resolveSenderRole(
  sender: ProviderIdentity,
  registeredOwnerIdentities: readonly ProviderIdentity[],
): RoleResolution {
  const isOwner = registeredOwnerIdentities.some((owner) => sameProviderIdentity(sender, owner));

  return isOwner
    ? { role: 'OWNER', reason: 'registered-owner-identity-match' }
    : { role: 'USER', reason: 'non-owner-identity' };
}
