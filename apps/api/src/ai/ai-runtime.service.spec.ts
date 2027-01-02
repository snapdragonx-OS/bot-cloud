import { describe, expect, it, vi } from 'vitest';

import { loadRuntimeEnvironment } from '@bot-cloud/config';

import { AiRuntimeService } from './ai-runtime.service.js';
import type { OwnedBotRuntimeService } from '../whatsapp/runtime/owned-bot-runtime.service.js';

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
    expect(runtime.listRegisteredProviders()).toEqual([]);
    expect(() => runtime.route).toThrow('not configured');
  });

  it('registers an account-scoped read-only OWN BOT status tool for the AI workflow', async () => {
    const runtime = new AiRuntimeService(loadRuntimeEnvironment(baseEnvironment));
    const ownBotRuntime = {
      findByUserAccountId: async (accountId: string) => (accountId === 'user-1' ? { id: 'own-1' } : undefined),
      getBotStatus: async () => ({
        recordStatus: 'CONNECTED' as const,
        sessionStatus: 'CONNECTED',
      }),
    } as unknown as Pick<OwnedBotRuntimeService, 'findByUserAccountId' | 'getBotStatus'>;

    runtime.registerOwnBotStatusTool(ownBotRuntime);

    expect(runtime.toolRegistry.listAvailableTools('USER')).toEqual(['own-bot.get-status']);
    await expect(
      runtime.toolRegistry.execute(
        'own-bot.get-status',
        {},
        {
          accountId: 'user-1',
          actorRole: 'USER',
          correlationId: 'test-correlation',
        },
      ),
    ).resolves.toEqual({
      exists: true,
      recordStatus: 'CONNECTED',
      sessionStatus: 'CONNECTED',
    });
    await expect(
      runtime.toolRegistry.execute(
        'own-bot.get-status',
        {},
        {
          accountId: 'user-2',
          actorRole: 'USER',
          correlationId: 'test-correlation',
        },
      ),
    ).resolves.toEqual({ exists: false });
  });

  it('rejects AI workflow execution when no provider is configured', async () => {
    const runtime = new AiRuntimeService(loadRuntimeEnvironment(baseEnvironment));
    await expect(runtime.runWorkflow('check own bot status', 'user-1', 'USER', 'correlation-1')).rejects.toThrow(
      'AI provider is not configured',
    );
  });

  it('routes every Master Bot user response through AI Orchestration with authenticated context', async () => {
    const runtime = new AiRuntimeService(
      loadRuntimeEnvironment({
        ...baseEnvironment,
        DASHSCOPE_API_KEY: 'test-key',
        ALIBABA_MODEL_STUDIO_BASE_URL: 'https://workspace.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1',
        ALIBABA_MODEL_STUDIO_MODEL: 'qwen-plus',
        ALIBABA_MODEL_STUDIO_VIDEO_MODEL: 'qwen3-vl-plus',
      }),
    );
    const run = vi.spyOn(runtime.orchestrator, 'run').mockResolvedValue({
      response: { outputText: 'Jawaban terorkestrasi.', toolCalls: [], finishReason: 'completed' },
      toolExecutions: [],
      limitReached: false,
    });
    const images = [{ data: Buffer.from('image'), mimeType: 'image/png' }];
    const controller = new AbortController();

    await expect(
      runtime.runMasterChat('Apa ini?', 'request-1', 'account-1', 'USER', images, controller.signal),
    ).resolves.toBe('Jawaban terorkestrasi.');

    expect(run).toHaveBeenCalledOnce();
    expect(run).toHaveBeenCalledWith(
      { providerId: 'alibaba-cloud', model: 'qwen3-vl-plus' },
      expect.objectContaining({
        input: 'Apa ini?',
        correlationId: 'request-1',
        images,
        signal: controller.signal,
      }),
      { accountId: 'account-1', actorRole: 'USER', correlationId: 'request-1', allowedToolNames: [] },
    );
  });

  it('routes image understanding through the configured visual model instead of the default text model', async () => {
    const runtime = new AiRuntimeService(
      loadRuntimeEnvironment({
        ...baseEnvironment,
        DASHSCOPE_API_KEY: 'test-key',
        ALIBABA_MODEL_STUDIO_BASE_URL: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
        ALIBABA_MODEL_STUDIO_MODEL: 'qwen-plus',
        ALIBABA_MODEL_STUDIO_VIDEO_MODEL: 'qwen3-vl-plus',
      }),
    );
    const run = vi.spyOn(runtime.orchestrator, 'run').mockResolvedValue({
      response: { outputText: 'Gambar berisi percakapan.', toolCalls: [], finishReason: 'completed' },
      toolExecutions: [],
      limitReached: false,
    });
    const image = { data: Buffer.from('image-bytes'), mimeType: 'image/jpeg' };
    await expect(runtime.runMasterChat('Ini apaan?', 'image-request-1', 'account-1', 'USER', [image])).resolves.toBe(
      'Gambar berisi percakapan.',
    );
    expect(run).toHaveBeenCalledWith(
      { providerId: 'alibaba-cloud', model: 'qwen3-vl-plus' },
      expect.objectContaining({ input: 'Ini apaan?', images: [image] }),
      { accountId: 'account-1', actorRole: 'USER', correlationId: 'image-request-1', allowedToolNames: [] },
    );
  });

  it('routes video understanding through the explicitly configured visual model and orchestrator', async () => {
    const runtime = new AiRuntimeService(
      loadRuntimeEnvironment({
        ...baseEnvironment,
        DASHSCOPE_API_KEY: 'test-key',
        ALIBABA_MODEL_STUDIO_BASE_URL: 'https://workspace.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1',
        ALIBABA_MODEL_STUDIO_MODEL: 'qwen-plus',
        ALIBABA_MODEL_STUDIO_VIDEO_MODEL: 'qwen3-vl-plus',
      }),
    );
    const run = vi.spyOn(runtime.orchestrator, 'run').mockResolvedValue({
      response: { outputText: 'Seseorang sedang berjalan.', toolCalls: [], finishReason: 'completed' },
      toolExecutions: [],
      limitReached: false,
    });
    const video = { data: Buffer.from('video-bytes'), mimeType: 'video/mp4' };
    const controller = new AbortController();

    await expect(
      runtime.runMasterChat(
        'Apa yang terlihat?',
        'video-request-1',
        'account-1',
        'USER',
        undefined,
        controller.signal,
        [video],
      ),
    ).resolves.toBe('Seseorang sedang berjalan.');

    expect(run).toHaveBeenCalledOnce();
    expect(run).toHaveBeenCalledWith(
      { providerId: 'alibaba-cloud', model: 'qwen3-vl-plus' },
      expect.objectContaining({
        input: 'Apa yang terlihat?',
        correlationId: 'video-request-1',
        videos: [video],
        signal: controller.signal,
        instructions: expect.stringContaining('Analisis hanya informasi visual'),
      }),
      { accountId: 'account-1', actorRole: 'USER', correlationId: 'video-request-1', allowedToolNames: [] },
    );
  });

  it('routes question-driven PDF understanding through the configured document model and orchestrator', async () => {
    const runtime = new AiRuntimeService(
      loadRuntimeEnvironment({
        ...baseEnvironment,
        DASHSCOPE_API_KEY: 'test-key',
        ALIBABA_MODEL_STUDIO_BASE_URL: 'https://workspace.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1',
        ALIBABA_MODEL_STUDIO_MODEL: 'qwen-plus',
        ALIBABA_MODEL_STUDIO_DOCUMENT_MODEL: 'qwen3.8-flash',
      }),
    );
    const run = vi.spyOn(runtime.orchestrator, 'run').mockResolvedValue({
      response: { outputText: 'Tanggal laporan adalah 2 Januari 2027.', toolCalls: [], finishReason: 'completed' },
      toolExecutions: [],
      limitReached: false,
    });
    const document = {
      data: Buffer.from('%PDF-1.7\\nminimal-pdf'),
      mimeType: 'application/pdf' as const,
      filename: 'report.pdf',
      pageCount: 1,
    };
    const controller = new AbortController();

    await expect(
      runtime.runMasterChat(
        'Kapan tanggal laporan?',
        'document-request-1',
        'account-1',
        'USER',
        undefined,
        controller.signal,
        undefined,
        undefined,
        [document],
      ),
    ).resolves.toBe('Tanggal laporan adalah 2 Januari 2027.');

    expect(runtime.isDocumentConfigured).toBe(true);
    expect(run).toHaveBeenCalledWith(
      { providerId: 'alibaba-cloud', model: 'qwen3.8-flash' },
      expect.objectContaining({
        input: 'Kapan tanggal laporan?',
        correlationId: 'document-request-1',
        documents: [document],
        signal: controller.signal,
        instructions: expect.stringContaining('jangan otomatis merangkum'),
      }),
      { accountId: 'account-1', actorRole: 'USER', correlationId: 'document-request-1', allowedToolNames: [] },
    );
  });

  it('does not call the provider when the document model configuration is absent', async () => {
    const runtime = new AiRuntimeService(
      loadRuntimeEnvironment({
        ...baseEnvironment,
        DASHSCOPE_API_KEY: 'test-key',
        ALIBABA_MODEL_STUDIO_BASE_URL: 'https://workspace.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1',
        ALIBABA_MODEL_STUDIO_MODEL: 'qwen-plus',
      }),
    );
    const run = vi.spyOn(runtime.orchestrator, 'run');

    await expect(
      runtime.runMasterChat(
        'Apa isi PDF ini?',
        'document-request-2',
        'account-1',
        'USER',
        undefined,
        undefined,
        undefined,
        undefined,
        [{ data: Buffer.from('%PDF-1.7\\nminimal-pdf'), mimeType: 'application/pdf', filename: 'x.pdf', pageCount: 1 }],
      ),
    ).resolves.toContain('belum diaktifkan');

    expect(runtime.isDocumentConfigured).toBe(false);
    expect(run).not.toHaveBeenCalled();
  });

  it('routes audio understanding through the explicitly configured audio model and orchestrator', async () => {
    const runtime = new AiRuntimeService(
      loadRuntimeEnvironment({
        ...baseEnvironment,
        DASHSCOPE_API_KEY: 'test-key',
        ALIBABA_MODEL_STUDIO_BASE_URL: 'https://workspace.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1',
        ALIBABA_MODEL_STUDIO_MODEL: 'qwen-plus',
        ALIBABA_MODEL_STUDIO_AUDIO_MODEL: 'qwen-audio-3.1-understanding',
      }),
    );
    const run = vi.spyOn(runtime.orchestrator, 'run').mockResolvedValue({
      response: { outputText: 'Audio tersebut mengatakan Hallo.', toolCalls: [], finishReason: 'completed' },
      toolExecutions: [],
      limitReached: false,
    });
    const audio = { data: Buffer.from('audio-bytes'), mimeType: 'audio/ogg', format: 'ogg' as const };
    const controller = new AbortController();

    await expect(
      runtime.runMasterChat(
        'Apa isi voice note ini?',
        'audio-request-1',
        'account-1',
        'USER',
        undefined,
        controller.signal,
        undefined,
        [audio],
      ),
    ).resolves.toBe('Audio tersebut mengatakan Hallo.');

    expect(run).toHaveBeenCalledWith(
      { providerId: 'alibaba-cloud', model: 'qwen-audio-3.1-understanding' },
      expect.objectContaining({
        input: 'Apa isi voice note ini?',
        correlationId: 'audio-request-1',
        audios: [audio],
        signal: controller.signal,
        instructions: expect.stringContaining('Jangan mengidentifikasi pembicara'),
      }),
      { accountId: 'account-1', actorRole: 'USER', correlationId: 'audio-request-1', allowedToolNames: [] },
    );
  });

  it('does not call the provider when the audio model configuration is absent', async () => {
    const runtime = new AiRuntimeService(
      loadRuntimeEnvironment({
        ...baseEnvironment,
        DASHSCOPE_API_KEY: 'test-key',
        ALIBABA_MODEL_STUDIO_BASE_URL: 'https://workspace.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1',
        ALIBABA_MODEL_STUDIO_MODEL: 'qwen-plus',
      }),
    );
    const run = vi.spyOn(runtime.orchestrator, 'run');

    await expect(
      runtime.runMasterChat(
        'Transkripsikan audio ini.',
        'audio-request-2',
        'account-1',
        'USER',
        undefined,
        undefined,
        undefined,
        [{ data: Buffer.from('audio-bytes'), mimeType: 'audio/ogg', format: 'ogg' }],
      ),
    ).resolves.toContain('belum diaktifkan');

    expect(run).not.toHaveBeenCalled();
  });

  it('does not call the provider when video model configuration is absent', async () => {
    const runtime = new AiRuntimeService(
      loadRuntimeEnvironment({
        ...baseEnvironment,
        DASHSCOPE_API_KEY: 'test-key',
        ALIBABA_MODEL_STUDIO_BASE_URL: 'https://workspace.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1',
        ALIBABA_MODEL_STUDIO_MODEL: 'qwen-plus',
      }),
    );
    const run = vi.spyOn(runtime.orchestrator, 'run');

    await expect(
      runtime.runMasterChat('Jelaskan video ini.', 'video-request-2', 'account-1', 'USER', undefined, undefined, [
        { data: Buffer.from('video-bytes'), mimeType: 'video/mp4' },
      ]),
    ).resolves.toContain('belum diaktifkan');

    expect(run).not.toHaveBeenCalled();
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
    expect(runtime.listRegisteredProviders()).toEqual(['alibaba-cloud']);
    expect(runtime.route).toEqual({ providerId: 'alibaba-cloud', model: 'qwen-plus' });
  });
});
