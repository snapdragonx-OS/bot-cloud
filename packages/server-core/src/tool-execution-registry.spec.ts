import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { ToolExecutionRegistry } from './tool-execution-registry.js';

const context = {
  accountId: 'b9f9c9d4-6e5f-4b85-a0b0-8d8b2e9c7a11',
  actorRole: 'USER' as const,
  correlationId: '2c6f5e1a-0a9b-4e3d-9a42-0c1a5b8e2f11',
};

describe('ToolExecutionRegistry', () => {
  it('validates input and executes an authorized tool', async () => {
    const registry = new ToolExecutionRegistry();
    const execute = vi.fn(async (input: { readonly query: string }) => ({
      result: input.query.toUpperCase(),
    }));

    registry.register({
      name: 'user.lookup',
      description: 'Look up a user.',
      allowedRoles: ['USER'],
      riskLevel: 'low',
      riskLevel: 'low',
      inputSchema: z.object({ query: z.string().min(1) }),
      execute,
    });

    await expect(registry.execute('user.lookup', { query: 'hello' }, context)).resolves.toEqual({
      result: 'HELLO',
    });
    expect(execute).toHaveBeenCalledWith({ query: 'hello' }, context);
  });

  it('rejects tools outside the actor role', async () => {
    const registry = new ToolExecutionRegistry();
    const execute = vi.fn(async () => 'secret');

    registry.register({
      name: 'owner.recovery',
      description: 'Recover owner access.',
      allowedRoles: ['OWNER'],
      riskLevel: 'low',
      inputSchema: z.object({}),
      execute,
    });

    await expect(registry.execute('owner.recovery', {}, context)).rejects.toThrow('not authorized');
    expect(execute).not.toHaveBeenCalled();
  });

  it('rejects inputs that do not match the registered schema', async () => {
    const registry = new ToolExecutionRegistry();
    const execute = vi.fn(async () => 'ok');

    registry.register({
      name: 'user.lookup',
      description: 'Look up a user.',
      allowedRoles: ['USER'],
      riskLevel: 'low',
      riskLevel: 'low',
      inputSchema: z.object({ id: z.string().uuid() }),
      execute,
    });

    await expect(registry.execute('user.lookup', { id: 'not-a-uuid' }, context)).rejects.toThrow('does not match');
    expect(execute).not.toHaveBeenCalled();
  });

  it('does not allow duplicate tool registrations', () => {
    const registry = new ToolExecutionRegistry();
    const definition = {
      name: 'user.lookup',
      description: 'Look up a user.',
      allowedRoles: ['USER'] as const,
      riskLevel: 'low' as const,
      inputSchema: z.object({}),
      execute: async () => 'ok',
    };

    registry.register(definition);
    expect(() => registry.register(definition)).toThrow('already registered');
  });

  it('only lists tools available to the requested role', () => {
    const registry = new ToolExecutionRegistry();

    registry.register({
      name: 'user.lookup',
      description: 'Look up a user.',
      allowedRoles: ['USER'],
      riskLevel: 'low',
      inputSchema: z.object({}),
      execute: async () => 'user',
    });
    registry.register({
      name: 'owner.recovery',
      description: 'Recover owner access.',
      allowedRoles: ['OWNER'],
      riskLevel: 'low',
      inputSchema: z.object({}),
      execute: async () => 'owner',
    });

    expect(registry.listAvailableTools('USER')).toEqual(['user.lookup']);
    expect(registry.listAvailableTools('OWNER')).toEqual(['owner.recovery']);
  });

  it('exposes only role-authorized JSON schemas to the provider', () => {
    const registry = new ToolExecutionRegistry();
    registry.register({
      name: 'user.lookup',
      description: 'Look up a user.',
      allowedRoles: ['USER'],
      riskLevel: 'low',
      inputSchema: z.object({ query: z.string().min(1) }),
      execute: async () => 'ok',
    });
    registry.register({
      name: 'owner.recovery',
      description: 'Recover owner access.',
      allowedRoles: ['OWNER'],
      riskLevel: 'low',
      inputSchema: z.object({}),
      execute: async () => 'ok',
    });

    expect(registry.listAvailableDefinitions('USER')).toEqual([
      expect.objectContaining({
        name: 'user.lookup',
        description: 'Look up a user.',
        parameters: expect.objectContaining({
          type: 'object',
          properties: expect.objectContaining({ query: expect.objectContaining({ type: 'string' }) }),
        }),
      }),
    ]);
  });
  it('fails closed when account identity is blank and never invokes the tool', async () => {
    const registry = new ToolExecutionRegistry();
    const execute = vi.fn(async () => 'ok');
    registry.register({
      name: 'user.lookup',
      description: 'Look up a user.',
      allowedRoles: ['USER'],
      riskLevel: 'low',
      inputSchema: z.object({}).strict(),
      execute,
    });
    await expect(registry.execute('user.lookup', {}, { ...context, accountId: ' ' })).rejects.toThrow(
      'authenticated account context',
    );
    expect(execute).not.toHaveBeenCalled();
  });

  it('rejects unknown properties when a tool registers a strict Zod object schema', async () => {
    const registry = new ToolExecutionRegistry();
    const execute = vi.fn(async () => 'ok');
    registry.register({
      name: 'user.lookup',
      description: 'Look up a user.',
      allowedRoles: ['USER'],
      riskLevel: 'low',
      riskLevel: 'low',
      inputSchema: z.object({ query: z.string() }).strict(),
      execute,
    });
    await expect(
      registry.execute('user.lookup', { query: 'hello', accountId: 'other-tenant' }, context),
    ).rejects.toThrow('does not match');
    expect(execute).not.toHaveBeenCalled();
  });

  it('rejects tools without a riskLevel and requires userConfirmed for high-risk tools', async () => {
    const registry = new ToolExecutionRegistry();
    const execute = vi.fn(async () => ({ ok: true }));

    expect(() =>
      registry.register({
        name: 'bot.unclassified',
        description: 'Unclassified tool.',
        allowedRoles: ['USER'],
        inputSchema: z.object({}),
        execute,
      }),
    ).toThrow('valid riskLevel');

    registry.register({
      name: 'bot.delete',
      description: 'Delete a bot.',
      allowedRoles: ['USER'],
      riskLevel: 'low',
      riskLevel: 'high',
      inputSchema: z.object({}),
      execute,
    });

    await expect(registry.execute('bot.delete', {}, context)).rejects.toThrow('requires explicit user confirmation');
    expect(execute).not.toHaveBeenCalled();

    await expect(registry.execute('bot.delete', {}, { ...context, userConfirmed: true })).resolves.toEqual({
      ok: true,
    });
    expect(execute).toHaveBeenCalledTimes(1);
  });
});
