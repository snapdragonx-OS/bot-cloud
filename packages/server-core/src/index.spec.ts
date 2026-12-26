import { describe, expect, it } from 'vitest';

import { resolveSenderRole } from './index.js';

describe('resolveSenderRole', () => {
  it('recognizes only the configured OWNER number', () => {
    expect(
      resolveSenderRole(
        { phoneNumber: '+62 812-3456-7890' },
        '+6281234567890',
      ),
    ).toEqual({ role: 'OWNER', reason: 'configured-owner-match' });
  });

  it('routes all other senders to USER', () => {
    expect(resolveSenderRole({ phoneNumber: '+6281234567899' }, '+6281234567890')).toEqual({
      role: 'USER',
      reason: 'non-owner-sender',
    });
  });

  it('does not grant OWNER when phone alias is absent', () => {
    expect(resolveSenderRole({}, '+6281234567890')).toEqual({
      role: 'USER',
      reason: 'non-owner-sender',
    });
  });
});
