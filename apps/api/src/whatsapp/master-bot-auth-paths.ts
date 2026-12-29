import { isAbsolute, join, resolve } from 'node:path';

/**
 * Resolve legacy Master Bot auth directories for both repository-root and
 * npm-workspace working directories. npm runs workspace scripts with the
 * workspace directory as cwd, while the pairing CLI may be run from the repo
 * root. Keep both historical layouts available without depending on cwd.
 */
export function resolveMasterBotLegacyAuthDirectories(cwd: string): readonly string[] {
  const workspaceRoot = resolve(cwd);
  const repositoryRoot = workspaceRoot.endsWith(join('apps', 'api'))
    ? resolve(workspaceRoot, '..', '..')
    : workspaceRoot;

  const candidates = [
    join(repositoryRoot, 'apps', 'api', 'auth-state', 'master-bot'),
    join(repositoryRoot, 'auth-state', 'master-bot'),
  ];

  // Preserve a stable order and avoid duplicate paths when called from either
  // supported working directory.
  return [...new Set(candidates.map((candidate) => resolve(candidate)))];
}
