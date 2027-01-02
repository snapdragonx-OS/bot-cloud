import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { AiProviderGateway, type AiProvider } from './ai-provider-gateway.js';
import { AiToolOrchestrator } from './ai-tool-orchestrator.js';
import { ToolExecutionRegistry } from './tool-execution-registry.js';

const context = {
  accountId: 'b9f9c9d4-6e5f-4b85-a0b0-8d8b2e9c7a11',
  actorRole: 'USER' as const,
  correlationId: '2c6f5e1a-0a9b-4e3d-9a42-0c1a5b8e2f11',
};

function setup(generate: AiProvider['generate'], options: ConstructorParameters<typeof AiToolOrchestrator>[2] = {}) {
  const gateway = new AiProviderGateway();
  gateway.register({ providerId: 'test-provider', generate });
  const registry = new ToolExecutionRegistry();
  return {
    registry,
    orchestrator: new AiToolOrchestrator(gateway, registry, options),
  };
}

describe('AiToolOrchestrator', () => {
  it('executes authorized tool calls and returns the final provider response', async () => {
    const generate = vi
      .fn<AiProvider['generate']>()
      .mockResolvedValueOnce({
        toolCalls: [{ id: 'call-1', name: 'user.lookup', input: { query: 'sanji' } }],
        finishReason: 'tool-calls',
      })
      .mockResolvedValueOnce({
        outputText: 'User found.',
        toolCalls: [],
        finishReason: 'completed',
      });
    const { registry, orchestrator } = setup(generate);
    const execute = vi.fn(async (input: { query: string }) => ({ user: input.query }));

    registry.register({
      name: 'user.lookup',
      description: 'Look up a user.',
      allowedRoles: ['USER'],
      riskLevel: 'low',
      inputSchema: z.object({ query: z.string().min(1) }),
      execute,
    });

    const result = await orchestrator.run(
      { providerId: 'test-provider', model: 'test-model' },
      { input: 'Find Sanji.', correlationId: context.correlationId },
      context,
    );

    expect(result.response.outputText).toBe('User found.');
    expect(result.toolExecutions).toEqual([{ toolCallId: 'call-1', name: 'user.lookup', result: { user: 'sanji' } }]);
    expect(generate).toHaveBeenCalledTimes(2);
    expect(generate.mock.calls[1]?.[1].continuation).toEqual([
      {
        role: 'assistant-tool-calls',
        toolCalls: [{ id: 'call-1', name: 'user.lookup', input: { query: 'sanji' } }],
      },
      {
        role: 'tool-result',
        toolCallId: 'call-1',
        content: '{"user":"sanji"}',
      },
    ]);
  });

  it('does not expose tools unavailable to the actor role', async () => {
    const generate = vi.fn<AiProvider['generate']>().mockResolvedValue({
      outputText: 'No tools.',
      toolCalls: [],
      finishReason: 'completed',
    });
    const { registry, orchestrator } = setup(generate);

    registry.register({
      name: 'owner.recovery',
      description: 'Recover owner access.',
      allowedRoles: ['OWNER'],
      riskLevel: 'low',
      inputSchema: z.object({}),
      execute: async () => 'recovered',
    });

    await orchestrator.run(
      { providerId: 'test-provider', model: 'test-model' },
      { input: 'Help me.', correlationId: context.correlationId },
      context,
    );

    expect(generate.mock.calls[0]?.[1].tools).toEqual([]);
  });

  it('rejects unauthorized or unregistered tool calls before execution', async () => {
    const generate = vi.fn<AiProvider['generate']>().mockResolvedValue({
      toolCalls: [{ id: 'call-1', name: 'owner.recovery', input: {} }],
      finishReason: 'tool-calls',
    });
    const { registry, orchestrator } = setup(generate);
    registry.register({
      name: 'owner.recovery',
      description: 'Recover owner access.',
      allowedRoles: ['OWNER'],
      riskLevel: 'low',
      inputSchema: z.object({}),
      execute: vi.fn(async () => 'recovered'),
    });

    await expect(
      orchestrator.run(
        { providerId: 'test-provider', model: 'test-model' },
        { input: 'Do something.', correlationId: context.correlationId },
        context,
      ),
    ).rejects.toThrow('not authorized');
  });

  it('enforces a per-request tool allowlist for advertised and executed tools', async () => {
    const generate = vi.fn<AiProvider['generate']>().mockResolvedValue({
      toolCalls: [{ id: 'call-1', name: 'user.ping', input: {} }],
      finishReason: 'tool-calls',
    });
    const { registry, orchestrator } = setup(generate);
    const execute = vi.fn(async () => ({ ok: true }));
    registry.register({
      name: 'user.ping',
      description: 'Ping the service.',
      allowedRoles: ['USER'],
      riskLevel: 'low',
      inputSchema: z.object({}),
      execute,
    });

    await expect(
      orchestrator.run(
        { providerId: 'test-provider', model: 'test-model' },
        { input: 'Ping.', correlationId: context.correlationId },
        { ...context, allowedToolNames: [] },
      ),
    ).rejects.toThrow('not allowed in this AI execution context.');

    expect(generate.mock.calls[0]?.[1].tools).toEqual([]);
    expect(execute).not.toHaveBeenCalled();
  });

  it('stops after the configured maximum tool rounds', async () => {
    const generate = vi.fn<AiProvider['generate']>().mockResolvedValue({
      toolCalls: [{ id: 'call-1', name: 'user.ping', input: {} }],
      finishReason: 'tool-calls',
    });
    const { registry, orchestrator } = setup(generate, { maxToolRounds: 1 });
    registry.register({
      name: 'user.ping',
      description: 'Ping the service.',
      allowedRoles: ['USER'],
      riskLevel: 'low',
      inputSchema: z.object({}),
      execute: async () => ({ ok: true }),
    });

    const result = await orchestrator.run(
      { providerId: 'test-provider', model: 'test-model' },
      { input: 'Ping.', correlationId: context.correlationId },
      context,
    );

    expect(result.limitReached).toBe(true);
    expect(result.response.finishReason).toBe('max-output');
    expect(result.response.toolCalls).toEqual([]);
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it('rejects repeated tool-call identifiers', async () => {
    const generate = vi
      .fn<AiProvider['generate']>()
      .mockResolvedValueOnce({
        toolCalls: [{ id: 'call-1', name: 'user.ping', input: {} }],
        finishReason: 'tool-calls',
      })
      .mockResolvedValueOnce({
        toolCalls: [{ id: 'call-1', name: 'user.ping', input: {} }],
        finishReason: 'tool-calls',
      });
    const { registry, orchestrator } = setup(generate);
    registry.register({
      name: 'user.ping',
      description: 'Ping the service.',
      allowedRoles: ['USER'],
      riskLevel: 'low',
      inputSchema: z.object({}),
      execute: async () => ({ ok: true }),
    });

    await expect(
      orchestrator.run(
        { providerId: 'test-provider', model: 'test-model' },
        { input: 'Ping.', correlationId: context.correlationId },
        context,
      ),
    ).rejects.toThrow('repeated a tool call identifier');
  });
});
