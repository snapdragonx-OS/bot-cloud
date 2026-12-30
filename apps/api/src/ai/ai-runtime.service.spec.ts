import { describe, expect, it } from 'vitest';

import { loadRuntimeEnvironment } from '@bot-cloud/config';

import { AiRuntimeService } from './ai-runtime.service.js';

const baseEnvironment = {
  NODE_ENV: 'test',
  OWNER_WHATSAPP_NUMBER: '+6281234567890',
  MASTER_BOT_WHATSAPP_NUMBER: '+6281234567891',
  BOT_AUTH_ENCRYPTION_KEY: 'a'.repeat(64),
};

describe('AiRuntimeService', () => {
  it('starts without an AI provider when provider settings are absent', () => {
    const runtime = new AiRuntimeService(loadRuntimeEnvironment(baseEnvironment));

    expect(runtime.isConfigured).toBe(false);
    expect(runtime.providerGateway.listProviders()).toEqual([]);
    expect(() => runtime.route).toThrow('not configured');
  });

  it('registers Alibaba Model Studio when complete deployment settings are present', () => {
    const runtime = new AiRuntimeService(
      loadRuntimeEnvironment({
        ...baseEnvironment,
        DASHSCOPE_API_KEY: 'test-key',
        ALIBABA_MODEL_STUDIO_BASE_URL: 'https://workspace.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1',
        ALIBABA_MODEL_STUDIO_MODEL: 'qwen-plus',
      }),
    );

    expect(runtime.isConfigured).toBe(true);
    expect(runtime.providerGateway.listProviders()).toEqual(['alibaba-cloud']);
    expect(runtime.route).toEqual({ providerId: 'alibaba-cloud', model: 'qwen-plus' });
  });
});
