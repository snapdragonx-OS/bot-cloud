import type { GroupCommandDefinition } from './group-command.types.js';

export const DEFAULT_GROUP_COMMANDS: readonly GroupCommandDefinition[] = [
  { command: '.bot leave', accessPolicy: 'OWNER_ONLY', action: { type: 'BOT_LEAVE' } },
  { command: '.h', accessPolicy: 'ADMIN_ONLY', action: { type: 'HIDE_TAG' } },
  { command: '.gc open', accessPolicy: 'ADMIN_ONLY', action: { type: 'SET_MESSAGING_MODE', mode: 'OPEN' } },
  { command: '.gc close', accessPolicy: 'ADMIN_ONLY', action: { type: 'SET_MESSAGING_MODE', mode: 'CLOSED' } },
  { command: '.gc info', accessPolicy: 'ADMIN_ONLY', action: { type: 'GET_GROUP_INFO' } },
  { command: '.gc set name', accessPolicy: 'ADMIN_ONLY', action: { type: 'SET_GROUP_NAME' } },
  { command: '.gc set desc', accessPolicy: 'ADMIN_ONLY', action: { type: 'SET_GROUP_DESC' } },
  { command: '.gc setrules', accessPolicy: 'ADMIN_ONLY', action: { type: 'SET_GROUP_RULES' } },
  { command: '.gc admins', accessPolicy: 'ADMIN_ONLY', action: { type: 'LIST_GROUP_ADMINS' } },
  { command: '.gc count', accessPolicy: 'ADMIN_ONLY', action: { type: 'COUNT_GROUP_MEMBERS' } },
  { command: '.promote', accessPolicy: 'ADMIN_ONLY', action: { type: 'PROMOTE_PARTICIPANT' } },
  { command: '.demote', accessPolicy: 'ADMIN_ONLY', action: { type: 'DEMOTE_PARTICIPANT' } },
  { command: '.kick', accessPolicy: 'ADMIN_ONLY', action: { type: 'KICK_PARTICIPANT' } },
  { command: '.ban', accessPolicy: 'ADMIN_ONLY', action: { type: 'BAN_PARTICIPANT' } },
  { command: '.antilink on', accessPolicy: 'ADMIN_ONLY', action: { type: 'SET_ANTILINK', enabled: true } },
  { command: '.antilink off', accessPolicy: 'ADMIN_ONLY', action: { type: 'SET_ANTILINK', enabled: false } },
  { command: '.antisticker on', accessPolicy: 'ADMIN_ONLY', action: { type: 'SET_ANTISTICKER', enabled: true } },
  { command: '.antisticker off', accessPolicy: 'ADMIN_ONLY', action: { type: 'SET_ANTISTICKER', enabled: false } },
];

function normalizeCommand(input: string): string | undefined {
  const normalized = input.trim().toLowerCase().replace(/\s+/g, ' ');
  return normalized.startsWith('.') && normalized.length > 1 ? normalized : undefined;
}

/**
 * Exact allowlist for commands accepted in WhatsApp groups.
 * Unknown commands never enter onboarding, identity lookup, or feature handlers.
 */
export class GroupCommandRegistry {
  private readonly commands = new Map<string, GroupCommandDefinition>();

  constructor(definitions: readonly GroupCommandDefinition[] = DEFAULT_GROUP_COMMANDS) {
    for (const definition of definitions) this.register(definition);
  }

  register(definition: GroupCommandDefinition): void {
    const command = normalizeCommand(definition.command);
    if (!command) throw new Error('Group command must use the dot prefix.');
    if (this.commands.has(command)) throw new Error(`Group command "${command}" is already registered.`);

    this.commands.set(command, Object.freeze({ ...definition, command }));
  }

  resolve(input: string): GroupCommandDefinition | undefined {
    const normalized = normalizeCommand(input);
    if (!normalized) return undefined;

    const exact = this.commands.get(normalized);
    if (exact) return exact;

    const trimmed = input.trim();
    const lower = trimmed.toLowerCase();

    if (lower.startsWith('.h ')) {
      const def = this.commands.get('.h');
      const text = trimmed.slice('.h '.length).trim();
      return def ? { ...def, action: { type: 'HIDE_TAG', text } } : undefined;
    }
    if (lower.startsWith('.gc set name ')) {
      const def = this.commands.get('.gc set name');
      const name = trimmed.slice('.gc set name '.length).trim();
      return def ? { ...def, action: { type: 'SET_GROUP_NAME', name } } : undefined;
    }
    if (lower.startsWith('.gc set desc ')) {
      const def = this.commands.get('.gc set desc');
      const description = trimmed.slice('.gc set desc '.length).trim();
      return def ? { ...def, action: { type: 'SET_GROUP_DESC', description } } : undefined;
    }
    if (lower.startsWith('.gc setrules ')) {
      const def = this.commands.get('.gc setrules');
      const rules = trimmed.slice('.gc setrules '.length).trim();
      return def ? { ...def, action: { type: 'SET_GROUP_RULES', rules } } : undefined;
    }
    for (const prefix of ['.promote', '.demote', '.kick', '.ban']) {
      if (lower === prefix || lower.startsWith(`${prefix} `)) {
        return this.commands.get(prefix);
      }
    }

    return undefined;
  }

  list(): readonly GroupCommandDefinition[] {
    return [...this.commands.values()];
  }
}
