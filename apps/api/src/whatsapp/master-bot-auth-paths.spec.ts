import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';

import { resolveMasterBotLegacyAuthDirectories } from './master-bot-auth-paths.js';

describe('resolveMasterBotLegacyAuthDirectories', () => {
  it('resolves both legacy layouts from the repository root', () => {
    expect(resolveMasterBotLegacyAuthDirectories('F:/bot-cloud')).toEqual([
      resolve('F:/bot-cloud/apps/api/auth-state/master-bot'),
      resolve('F:/bot-cloud/auth-state/master-bot'),
    ]);
  });

  it('resolves the same legacy layouts from the API workspace cwd', () => {
    expect(resolveMasterBotLegacyAuthDirectories('F:/bot-cloud/apps/api')).toEqual([
      resolve('F:/bot-cloud/apps/api/auth-state/master-bot'),
      resolve('F:/bot-cloud/auth-state/master-bot'),
    ]);
  });

  it('does not return duplicate candidates', () => {
    const paths = resolveMasterBotLegacyAuthDirectories('F:/bot-cloud/apps/api');
    expect(new Set(paths).size).toBe(paths.length);
  });
});
