import { describe, expect, it } from 'vitest';

import { loadRuntimeEnvironment } from './index.js';

const validEnvironment = {
  NODE_ENV: 'test',
  PORT: '3100',
  OWNER_WHATSAPP_NUMBER: '+6281234567890',
  MASTER_BOT_WHATSAPP_NUMBER: '+6281234567891',
  BOT_AUTH_ENCRYPTION_KEY: 'a'.repeat(64),
};

describe('loadRuntimeEnvironment', () => {
  it('parses valid deployment configuration without requiring an AI provider', () => {
    expect(loadRuntimeEnvironment(validEnvironment)).toMatchObject({
      NODE_ENV: 'test',
      PORT: 3100,
      OWNER_WHATSAPP_NUMBER: '+6281234567890',
      MASTER_BOT_WHATSAPP_NUMBER: '+6281234567891',
    });
  });

  it('accepts complete Alibaba Model Studio configuration', () => {
    expect(
      loadRuntimeEnvironment({
        ...validEnvironment,
        DASHSCOPE_API_KEY: 'test-key',
        ALIBABA_MODEL_STUDIO_BASE_URL: 'https://workspace.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1',
        ALIBABA_MODEL_STUDIO_MODEL: 'qwen-plus',
      }),
    ).toMatchObject({
      DASHSCOPE_API_KEY: 'test-key',
      ALIBABA_MODEL_STUDIO_MODEL: 'qwen-plus',
    });
  });

  it('accepts a separately configured Alibaba visual understanding model', () => {
    expect(
      loadRuntimeEnvironment({
        ...validEnvironment,
        DASHSCOPE_API_KEY: 'test-key',
        ALIBABA_MODEL_STUDIO_BASE_URL: 'https://workspace.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1',
        ALIBABA_MODEL_STUDIO_MODEL: 'qwen-plus',
        ALIBABA_MODEL_STUDIO_VIDEO_MODEL: 'qwen3-vl-plus',
      }),
    ).toMatchObject({ ALIBABA_MODEL_STUDIO_VIDEO_MODEL: 'qwen3-vl-plus' });
  });

  it('rejects a video model when the Alibaba provider is not fully configured', () => {
    expect(() =>
      loadRuntimeEnvironment({
        ...validEnvironment,
        ALIBABA_MODEL_STUDIO_VIDEO_MODEL: 'qwen3-vl-plus',
      }),
    ).toThrow('video model requires complete Alibaba Model Studio provider configuration');
  });

  it('accepts a separately configured Alibaba PDF document understanding model', () => {
    expect(
      loadRuntimeEnvironment({
        ...validEnvironment,
        DASHSCOPE_API_KEY: 'test-key',
        ALIBABA_MODEL_STUDIO_BASE_URL: 'https://workspace.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1',
        ALIBABA_MODEL_STUDIO_MODEL: 'qwen-plus',
        ALIBABA_MODEL_STUDIO_DOCUMENT_MODEL: 'qwen3.8-flash',
      }),
    ).toMatchObject({ ALIBABA_MODEL_STUDIO_DOCUMENT_MODEL: 'qwen3.8-flash' });
  });

  it('rejects a document model when the Alibaba provider is not fully configured', () => {
    expect(() =>
      loadRuntimeEnvironment({
        ...validEnvironment,
        ALIBABA_MODEL_STUDIO_DOCUMENT_MODEL: 'qwen3.8-flash',
      }),
    ).toThrow('document model requires complete Alibaba Model Studio provider configuration');
  });

  it('accepts a separately configured Alibaba audio understanding model', () => {
    expect(
      loadRuntimeEnvironment({
        ...validEnvironment,
        DASHSCOPE_API_KEY: 'test-key',
        ALIBABA_MODEL_STUDIO_BASE_URL: 'https://workspace.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1',
        ALIBABA_MODEL_STUDIO_MODEL: 'qwen-plus',
        ALIBABA_MODEL_STUDIO_AUDIO_MODEL: 'qwen-audio-3.1-understanding',
      }),
    ).toMatchObject({ ALIBABA_MODEL_STUDIO_AUDIO_MODEL: 'qwen-audio-3.1-understanding' });
  });

  it('rejects an audio model when the Alibaba provider is not fully configured', () => {
    expect(() =>
      loadRuntimeEnvironment({
        ...validEnvironment,
        ALIBABA_MODEL_STUDIO_AUDIO_MODEL: 'qwen-audio-3.1-understanding',
      }),
    ).toThrow('audio model requires complete Alibaba Model Studio provider configuration');
  });

  it('accepts separate pooled and direct PostgreSQL URLs', () => {
    expect(
      loadRuntimeEnvironment({
        ...validEnvironment,
        DATABASE_URL: 'postgresql://runtime:secret@ep-pooler.example.neon.tech/neondb?sslmode=require',
        DATABASE_DIRECT_URL: 'postgresql://migration:secret@ep.example.neon.tech/neondb?sslmode=require',
      }),
    ).toMatchObject({
      DATABASE_URL: 'postgresql://runtime:secret@ep-pooler.example.neon.tech/neondb?sslmode=require',
      DATABASE_DIRECT_URL: 'postgresql://migration:secret@ep.example.neon.tech/neondb?sslmode=require',
    });
  });

  it('accepts a separate non-production test database URL', () => {
    expect(
      loadRuntimeEnvironment({
        ...validEnvironment,
        TEST_DATABASE_URL: 'postgresql://test:secret@test-pooler.example.neon.tech/neondb?sslmode=require',
      }),
    ).toMatchObject({ TEST_DATABASE_URL: expect.stringContaining('test-pooler') });
  });

  it('rejects a missing auth-state encryption key in every environment', () => {
    const incomplete = { ...validEnvironment };
    delete (incomplete as Partial<typeof validEnvironment>).BOT_AUTH_ENCRYPTION_KEY;
    expect(() => loadRuntimeEnvironment(incomplete)).toThrow('BOT_AUTH_ENCRYPTION_KEY');
  });

  it('accepts a 32-byte hexadecimal auth-state encryption key', () => {
    expect(
      loadRuntimeEnvironment({
        ...validEnvironment,
        BOT_AUTH_ENCRYPTION_KEY: 'a'.repeat(64),
      }),
    ).toMatchObject({ BOT_AUTH_ENCRYPTION_KEY: 'a'.repeat(64) });
  });

  it('treats empty optional environment values as unset', () => {
    expect(
      loadRuntimeEnvironment({
        ...validEnvironment,
        DATABASE_URL: '',
        DATABASE_DIRECT_URL: '',
        DASHSCOPE_API_KEY: '',
        ALIBABA_MODEL_STUDIO_BASE_URL: '',
        ALIBABA_MODEL_STUDIO_MODEL: '',
      }),
    ).toMatchObject({ DATABASE_URL: undefined, DATABASE_DIRECT_URL: undefined });
  });

  it('rejects an auth-state encryption key with the wrong length or encoding', () => {
    expect(() =>
      loadRuntimeEnvironment({
        ...validEnvironment,
        BOT_AUTH_ENCRYPTION_KEY: 'not-a-key',
      }),
    ).toThrow('Runtime configuration is invalid');
  });

  it('rejects non-PostgreSQL database URLs', () => {
    expect(() =>
      loadRuntimeEnvironment({
        ...validEnvironment,
        DATABASE_URL: 'https://example.com/database',
      }),
    ).toThrow('Runtime configuration is invalid');
  });

  it('rejects partial Alibaba Model Studio configuration', () => {
    expect(() =>
      loadRuntimeEnvironment({
        ...validEnvironment,
        DASHSCOPE_API_KEY: 'test-key',
      }),
    ).toThrow('Runtime configuration is invalid');
  });

  it('rejects a non-HTTPS Alibaba endpoint', () => {
    expect(() =>
      loadRuntimeEnvironment({
        ...validEnvironment,
        DASHSCOPE_API_KEY: 'test-key',
        ALIBABA_MODEL_STUDIO_BASE_URL: 'http://example.com/v1',
        ALIBABA_MODEL_STUDIO_MODEL: 'qwen-plus',
      }),
    ).toThrow('Runtime configuration is invalid');
  });

  it('rejects credential-bearing Alibaba endpoint URLs', () => {
    expect(() =>
      loadRuntimeEnvironment({
        ...validEnvironment,
        DASHSCOPE_API_KEY: 'test-key',
        ALIBABA_MODEL_STUDIO_BASE_URL: 'https://user:password@example.com/compatible-mode/v1',
        ALIBABA_MODEL_STUDIO_MODEL: 'qwen-plus',
      }),
    ).toThrow('Runtime configuration is invalid');
  });

  it('rejects missing OWNER identity', () => {
    const incomplete = { ...validEnvironment };
    delete (incomplete as Partial<typeof validEnvironment>).OWNER_WHATSAPP_NUMBER;
    expect(() => loadRuntimeEnvironment(incomplete)).toThrow('Runtime configuration is invalid');
  });

  it('rejects malformed phone numbers', () => {
    expect(() =>
      loadRuntimeEnvironment({
        ...validEnvironment,
        OWNER_WHATSAPP_NUMBER: '081234567890',
      }),
    ).toThrow('Runtime configuration is invalid');
  });

  it('rejects identical OWNER and Master Bot identities', () => {
    expect(() =>
      loadRuntimeEnvironment({
        ...validEnvironment,
        MASTER_BOT_WHATSAPP_NUMBER: validEnvironment.OWNER_WHATSAPP_NUMBER,
      }),
    ).toThrow('must be different');
  });
});
