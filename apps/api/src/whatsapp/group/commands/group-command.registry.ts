import type { GroupCommandDefinition } from './group-command.types.js';

export const DEFAULT_GROUP_COMMANDS: readonly GroupCommandDefinition[] = [
  {
    command: '.gc open',
    accessPolicy: 'ADMIN_ONLY',
    action: { type: 'SET_MESSAGING_MODE', mode: 'OPEN' },
  },
  {
    command: '.gc close',
    accessPolicy: 'ADMIN_ONLY',
    action: { type: 'SET_MESSAGING_MODE', mode: 'CLOSED' },
  },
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
    const command = normalizeCommand(input);
    return command ? this.commands.get(command) : undefined;
  }

  list(): readonly GroupCommandDefinition[] {
    return [...this.commands.values()];
  }
}
