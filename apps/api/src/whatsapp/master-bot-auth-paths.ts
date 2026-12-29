import { basename, dirname, join, resolve } from 'node:path';

/**
 * Resolve legacy Master Bot auth directories for both repository-root and
 * npm-workspace working directories. npm runs workspace scripts with the
 * workspace directory as cwd, while the pairing CLI may be run from the repo
 * root. Keep both historical layouts available without depending on cwd.
 */
export function resolveMasterBotLegacyAuthDirectories(cwd: string): readonly string[] {
  const workingDirectory = resolve(cwd);
  const repositoryRoot =
    basename(workingDirectory) === 'api' && basename(dirname(workingDirectory)) === 'apps'
      ? resolve(workingDirectory, '..', '..')
      : workingDirectory;

  const candidates = [
    join(repositoryRoot, 'apps', 'api', 'auth-state', 'master-bot'),
    join(repositoryRoot, 'auth-state', 'master-bot'),
  ];

  return [...new Set(candidates.map((candidate) => resolve(candidate)))];
}
