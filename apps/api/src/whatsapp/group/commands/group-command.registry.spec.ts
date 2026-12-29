import { describe, expect, it } from 'vitest';

import { GroupCommandRegistry } from './group-command.registry.js';

describe('GroupCommandRegistry', () => {
  it('resolves only exact registered commands', () => {
    const registry = new GroupCommandRegistry();

    expect(registry.resolve('.gc close')?.action).toEqual({
      type: 'SET_MESSAGING_MODE',
      mode: 'CLOSED',
    });
    expect(registry.resolve('  .GC   OPEN  ')?.action).toEqual({
      type: 'SET_MESSAGING_MODE',
      mode: 'OPEN',
    });

    expect(registry.resolve('hello')).toBeUndefined();
    expect(registry.resolve('gc close')).toBeUndefined();
    expect(registry.resolve('.gc reset')).toBeUndefined();
    expect(registry.resolve('.gc close now')).toBeUndefined();
    expect(registry.resolve('.random command')).toBeUndefined();
  });

  it('rejects duplicate command registrations after normalization', () => {
    expect(
      () =>
        new GroupCommandRegistry([
          {
            command: '.gc close',
            accessPolicy: 'ADMIN_ONLY',
            action: { type: 'SET_MESSAGING_MODE', mode: 'CLOSED' },
          },
          {
            command: '.GC   CLOSE',
            accessPolicy: 'ADMIN_ONLY',
            action: { type: 'SET_MESSAGING_MODE', mode: 'CLOSED' },
          },
        ]),
    ).toThrow(/already registered/);
  });

  it('rejects command definitions without the required dot prefix', () => {
    expect(
      () =>
        new GroupCommandRegistry([
          {
            command: 'gc close',
            accessPolicy: 'ADMIN_ONLY',
            action: { type: 'SET_MESSAGING_MODE', mode: 'CLOSED' },
          },
        ]),
    ).toThrow(/dot prefix/);
  });
});
