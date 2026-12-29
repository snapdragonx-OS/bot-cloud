import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';

import { resolveMasterBotLegacyAuthDirectories } from './master-bot-auth-paths.js';

describe('resolveMasterBotLegacyAuthDirectories', () => {
  it('resolves both legacy layouts from the repository root', () => {
    const repositoryRoot = resolve('repository-root');
    expect(resolveMasterBotLegacyAuthDirectories(repositoryRoot)).toEqual([
      resolve(repositoryRoot, 'apps', 'api', 'auth-state', 'master-bot'),
      resolve(repositoryRoot, 'auth-state', 'master-bot'),
    ]);
  });

  it('resolves the same legacy layouts from the API workspace cwd', () => {
    const repositoryRoot = resolve('repository-root');
    const workspaceDirectory = resolve(repositoryRoot, 'apps', 'api');
    expect(resolveMasterBotLegacyAuthDirectories(workspaceDirectory)).toEqual([
      resolve(repositoryRoot, 'apps', 'api', 'auth-state', 'master-bot'),
      resolve(repositoryRoot, 'auth-state', 'master-bot'),
    ]);
  });

  it('does not return duplicate candidates', () => {
    const paths = resolveMasterBotLegacyAuthDirectories(resolve('repository-root', 'apps', 'api'));
    expect(new Set(paths).size).toBe(paths.length);
  });
});
