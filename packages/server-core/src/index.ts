import type { BotCloudRole } from '@bot-cloud/contracts';

export interface SenderIdentity {
  readonly phoneNumber?: string;
}

export interface RoleResolution {
  readonly role: BotCloudRole;
  readonly reason: 'configured-owner-match' | 'non-owner-sender';
}

function normalizeInternationalNumber(value: string): string {
  return value.replace(/[\s()-]/g, '');
}

export function resolveSenderRole(
  sender: SenderIdentity,
  configuredOwnerNumber: string,
): RoleResolution {
  if (!sender.phoneNumber) {
    return { role: 'USER', reason: 'non-owner-sender' };
  }

  const matchesOwner =
    normalizeInternationalNumber(sender.phoneNumber) ===
    normalizeInternationalNumber(configuredOwnerNumber);

  return matchesOwner
    ? { role: 'OWNER', reason: 'configured-owner-match' }
    : { role: 'USER', reason: 'non-owner-sender' };
}
