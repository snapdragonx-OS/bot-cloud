import { describe, expect, it, vi } from 'vitest';

import { AiProviderGateway, type AiProvider } from './ai-provider-gateway.js';

describe('AiProviderGateway', () => {
  it('routes a current request and configured model to the selected provider', async () => {
    const gateway = new AiProviderGateway();
    const generate = vi.fn(async () => ({
      outputText: 'ready',
      toolCalls: [],
      finishReason: 'completed' as const,
    }));
    const provider: AiProvider = { providerId: 'alibaba-cloud', generate };
    gateway.register(provider);

    const request = {
      input: 'Summarize this current request.',
      correlationId: '2c6f5e1a-0a9b-4e3d-9a42-0c1a5b8e2f11',
    };

    await expect(
      gateway.generate({ providerId: 'alibaba-cloud', model: 'configured-model' }, request),
    ).resolves.toEqual({
      outputText: 'ready',
      toolCalls: [],
      finishReason: 'completed',
    });
    expect(generate).toHaveBeenCalledWith('configured-model', request);
  });

  it('rejects unknown providers instead of silently falling back', async () => {
    const gateway = new AiProviderGateway();

    await expect(
      gateway.generate(
        { providerId: 'unknown-provider', model: 'model-a' },
        { input: 'hello', correlationId: 'request-1' },
      ),
    ).rejects.toThrow('not registered');
  });

  it('rejects blank model identifiers', async () => {
    const gateway = new AiProviderGateway();
    const generate = vi.fn();
    gateway.register({ providerId: 'provider-one', generate });

    await expect(
      gateway.generate(
        { providerId: 'provider-one', model: '  ' },
        { input: 'hello', correlationId: 'request-1' },
      ),
    ).rejects.toThrow('model identifier is required');
    expect(generate).not.toHaveBeenCalled();
  });

  it('prevents duplicate provider registration', () => {
    const gateway = new AiProviderGateway();
    const provider: AiProvider = {
      providerId: 'provider-one',
      generate: async () => ({
        toolCalls: [],
        finishReason: 'completed',
      }),
    };

    gateway.register(provider);
    expect(() => gateway.register(provider)).toThrow('already registered');
  });

  it('lists registered providers without exposing adapter instances', () => {
    const gateway = new AiProviderGateway();
    const provider = (providerId: string): AiProvider => ({
      providerId,
      generate: async () => ({ toolCalls: [], finishReason: 'completed' }),
    });

    gateway.register(provider('provider-two'));
    gateway.register(provider('provider-one'));

    expect(gateway.listProviders()).toEqual(['provider-one', 'provider-two']);
  });
});
