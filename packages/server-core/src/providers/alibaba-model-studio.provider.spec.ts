import { describe, expect, it, vi } from 'vitest';

import { AlibabaModelStudioProvider } from './alibaba-model-studio.provider.js';

const options = {
  apiKey: 'test-secret',
  baseUrl: 'https://workspace.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1',
};

describe('AlibabaModelStudioProvider', () => {
  it('sends the current input, optional tools, and selected model to Model Studio', async () => {
    const fetchImpl: typeof fetch = vi.fn(async (_input, init) => {
      expect(init?.headers).toMatchObject({
        authorization: 'Bearer test-secret',
        'content-type': 'application/json',
      });
      const body = JSON.parse(String(init?.body)) as {
        model: string;
        messages: Array<{ role: string; content: string }>;
        tools: Array<{ type: string; function: { name: string } }>;
      };
      expect(body).toEqual({
        model: 'qwen-plus',
        messages: [
          { role: 'system', content: 'Use authorized tools only.' },
          { role: 'user', content: 'Find the current account status.' },
        ],
        tools: [
          {
            type: 'function',
            function: {
              name: 'account.status',
              description: 'Read account status.',
              parameters: { type: 'object', properties: {} },
            },
          },
        ],
      });
      return new Response(
        JSON.stringify({
          id: 'completion-123',
          choices: [
            {
              finish_reason: 'tool_calls',
              message: {
                content: null,
                tool_calls: [
                  {
                    id: 'call-1',
                    function: { name: 'account.status', arguments: '{"includeUsage":true}' },
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    });

    const provider = new AlibabaModelStudioProvider({ ...options, fetchImpl });
    await expect(
      provider.generate('qwen-plus', {
        input: 'Find the current account status.',
        instructions: 'Use authorized tools only.',
        correlationId: 'request-123',
        tools: [
          {
            name: 'account.status',
            description: 'Read account status.',
            parameters: { type: 'object', properties: {} },
          },
        ],
      }),
    ).resolves.toEqual({
      toolCalls: [{ id: 'call-1', name: 'account.status', input: { includeUsage: true } }],
      finishReason: 'tool-calls',
      providerRequestId: 'completion-123',
    });

    expect(fetchImpl).toHaveBeenCalledWith(
      'https://workspace.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1/chat/completions',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('sends a transient inline PDF file_data block and the user question to the document model', async () => {
    const pdf = Buffer.from('%PDF-1.7\\nminimal-pdf');
    const fetchImpl: typeof fetch = vi.fn(async (_input, init) => {
      const body = JSON.parse(String(init?.body)) as {
        model: string;
        messages: Array<{ role: string; content: unknown }>;
      };
      expect(body).toEqual({
        model: 'qwen3.8-flash',
        messages: [
          { role: 'system', content: 'Answer only the specific question from the PDF.' },
          {
            role: 'user',
            content: [
              {
                type: 'file',
                file: {
                  filename: 'report.pdf',
                  file_data: 'data:application/pdf;base64,' + pdf.toString('base64'),
                },
              },
              { type: 'text', text: 'What is the report date?' },
            ],
          },
        ],
      });
      return new Response(
        JSON.stringify({
          id: 'document-request-id',
          choices: [{ finish_reason: 'stop', message: { content: 'The report date is 2 January 2027.' } }],
        }),
        { status: 200 },
      );
    });
    const provider = new AlibabaModelStudioProvider({ ...options, fetchImpl });

    await expect(
      provider.generate('qwen3.8-flash', {
        input: 'What is the report date?',
        instructions: 'Answer only the specific question from the PDF.',
        correlationId: 'document-request-1',
        documents: [{ data: pdf, mimeType: 'application/pdf', filename: 'report.pdf', pageCount: 2 }],
      }),
    ).resolves.toMatchObject({
      outputText: 'The report date is 2 January 2027.',
      finishReason: 'completed',
      providerRequestId: 'document-request-id',
    });
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it('rejects unsupported, oversized, invalid, or mixed PDF inputs before sending them', async () => {
    const fetchImpl: typeof fetch = vi.fn();
    const provider = new AlibabaModelStudioProvider({ ...options, fetchImpl });
    const pdf = Buffer.from('%PDF-1.7\\nminimal-pdf');

    await expect(
      provider.generate('qwen3.8-flash', {
        input: 'Question?',
        correlationId: 'document-too-large',
        documents: [{ data: Buffer.alloc(7_000_000), mimeType: 'application/pdf', filename: 'x.pdf', pageCount: 1 }],
      }),
    ).rejects.toThrow('supported local Base64 input limit');
    await expect(
      provider.generate('qwen3.8-flash', {
        input: 'Question?',
        correlationId: 'document-bad-type',
        documents: [{ data: pdf, mimeType: 'text/plain' as 'application/pdf', filename: 'x.pdf', pageCount: 1 }],
      }),
    ).rejects.toThrow('Unsupported document MIME type');
    await expect(
      provider.generate('qwen3.8-flash', {
        input: 'Question?',
        correlationId: 'document-mixed',
        images: [{ data: Buffer.from('image'), mimeType: 'image/png' }],
        documents: [{ data: pdf, mimeType: 'application/pdf', filename: 'x.pdf', pageCount: 1 }],
      }),
    ).rejects.toThrow('no mixed media');
    await expect(
      provider.generate('qwen3.8-flash', {
        input: 'Question?',
        correlationId: 'document-invalid',
        documents: [{ data: Buffer.from('not a pdf'), mimeType: 'application/pdf', filename: 'x.pdf', pageCount: 1 }],
      }),
    ).rejects.toThrow('not a valid PDF');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('rejects document page counts outside the application limit', async () => {
    const fetchImpl: typeof fetch = vi.fn();
    const provider = new AlibabaModelStudioProvider({ ...options, fetchImpl });

    await expect(
      provider.generate('qwen3.8-flash', {
        input: 'Question?',
        correlationId: 'document-page-limit',
        documents: [
          {
            data: Buffer.from('%PDF-1.7\\nminimal-pdf'),
            mimeType: 'application/pdf',
            filename: 'x.pdf',
            pageCount: 51,
          },
        ],
      }),
    ).rejects.toThrow('page limit');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('sends a transient Base64 video_url and the user question to the visual model', async () => {
    const video = Buffer.from('temporary-video-bytes');
    const fetchImpl: typeof fetch = vi.fn(async (_input, init) => {
      const body = JSON.parse(String(init?.body)) as {
        model: string;
        messages: Array<{ role: string; content: Array<Record<string, unknown>> }>;
      };
      expect(body).toEqual({
        model: 'qwen3-vl-plus',
        messages: [
          { role: 'system', content: 'Only describe visible visual content.' },
          {
            role: 'user',
            content: [
              {
                type: 'video_url',
                video_url: { url: 'data:video/mp4;base64,' + video.toString('base64') },
                fps: 1,
              },
              { type: 'text', text: 'Apa yang terlihat di video ini?' },
            ],
          },
        ],
      });
      return new Response(
        JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: 'Seseorang sedang berjalan.' } }] }),
        { status: 200 },
      );
    });
    const provider = new AlibabaModelStudioProvider({ ...options, fetchImpl });

    await expect(
      provider.generate('qwen3-vl-plus', {
        input: 'Apa yang terlihat di video ini?',
        instructions: 'Only describe visible visual content.',
        correlationId: 'video-request-1',
        videos: [{ data: video, mimeType: 'video/mp4' }],
      }),
    ).resolves.toMatchObject({ outputText: 'Seseorang sedang berjalan.', finishReason: 'completed' });
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it('rejects oversized, unsupported, or mixed video inputs before sending them', async () => {
    const fetchImpl: typeof fetch = vi.fn();
    const provider = new AlibabaModelStudioProvider({ ...options, fetchImpl });

    await expect(
      provider.generate('qwen3-vl-plus', {
        input: 'Describe it.',
        correlationId: 'video-too-large',
        videos: [{ data: Buffer.alloc(7 * 1024 * 1024), mimeType: 'video/mp4' }],
      }),
    ).rejects.toThrow('supported local Base64 input limit');
    await expect(
      provider.generate('qwen3-vl-plus', {
        input: 'Describe it.',
        correlationId: 'video-bad-type',
        videos: [{ data: Buffer.from('video'), mimeType: 'video/unsupported' }],
      }),
    ).rejects.toThrow('Unsupported video MIME type');
    await expect(
      provider.generate('qwen3-vl-plus', {
        input: 'Describe it.',
        correlationId: 'video-mixed',
        images: [{ data: Buffer.from('image'), mimeType: 'image/png' }],
        videos: [{ data: Buffer.from('video'), mimeType: 'video/mp4' }],
      }),
    ).rejects.toThrow('cannot mix image and video');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('sends transient audio to the dedicated Model Studio audio-understanding endpoint', async () => {
    const audio = Buffer.from('temporary-audio-bytes');
    const fetchImpl: typeof fetch = vi.fn(async (input, init) => {
      expect(input).toBe(
        'https://workspace.ap-southeast-1.maas.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
      );
      expect(init?.headers).toMatchObject({ 'X-DashScope-SSE': 'disable' });
      expect(JSON.parse(String(init?.body))).toEqual({
        model: 'qwen-audio-3.1-understanding',
        input: {
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: 'Transcribe the speech accurately.\n\nApa isi voice note ini?' },
                {
                  type: 'input_audio',
                  input_audio: {
                    data: 'data:audio/ogg;base64,' + audio.toString('base64'),
                    format: 'ogg',
                  },
                },
              ],
            },
          ],
        },
        parameters: { incremental_output: false },
      });
      return new Response(
        JSON.stringify({
          output: { choices: [{ message: { content: [{ text: 'Hallo.' }] } }] },
          request_id: 'audio-request-id',
        }),
        { status: 200 },
      );
    });
    const provider = new AlibabaModelStudioProvider({ ...options, fetchImpl });

    await expect(
      provider.generate('qwen-audio-3.1-understanding', {
        input: 'Apa isi voice note ini?',
        instructions: 'Transcribe the speech accurately.',
        correlationId: 'audio-request-1',
        audios: [{ data: audio, mimeType: 'audio/ogg; codecs=opus', format: 'ogg' }],
      }),
    ).resolves.toMatchObject({
      outputText: 'Hallo.',
      finishReason: 'completed',
      providerRequestId: 'audio-request-id',
    });
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it('rejects invalid or oversized audio before calling Model Studio', async () => {
    const fetchImpl: typeof fetch = vi.fn();
    const provider = new AlibabaModelStudioProvider({ ...options, fetchImpl });

    await expect(
      provider.generate('qwen-audio-3.1-understanding', {
        input: 'Transcribe.',
        correlationId: 'audio-too-large',
        audios: [{ data: Buffer.alloc(7_000_001), mimeType: 'audio/ogg', format: 'ogg' }],
      }),
    ).rejects.toThrow('supported local Base64 input limit');
    await expect(
      provider.generate('qwen-audio-3.1-understanding', {
        input: 'Transcribe.',
        correlationId: 'audio-mixed',
        images: [{ data: Buffer.from('image'), mimeType: 'image/png' }],
        audios: [{ data: Buffer.from('audio'), mimeType: 'audio/ogg', format: 'ogg' }],
      }),
    ).rejects.toThrow('no mixed media');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('rejects missing credentials and non-HTTPS endpoints', () => {
    expect(() => new AlibabaModelStudioProvider({ ...options, apiKey: ' ' })).toThrow('API key is required');
    expect(() => new AlibabaModelStudioProvider({ ...options, baseUrl: 'http://localhost:3000/v1' })).toThrow(
      'must be HTTPS',
    );
    expect(
      () =>
        new AlibabaModelStudioProvider({
          ...options,
          baseUrl: 'https://user:password@example.com/v1',
        }),
    ).toThrow('must be HTTPS');
  });

  it('does not expose provider error response bodies', async () => {
    const fetchImpl: typeof fetch = vi.fn(async () => new Response('sensitive provider detail', { status: 401 }));
    const provider = new AlibabaModelStudioProvider({ ...options, fetchImpl });

    await expect(provider.generate('qwen-plus', { input: 'hello', correlationId: 'request-1' })).rejects.toThrow(
      'HTTP 401',
    );
  });

  it('serializes assistant tool calls and tool results for the next model turn', async () => {
    const fetchImpl: typeof fetch = vi.fn(async (_input, init) => {
      const body = JSON.parse(String(init?.body)) as {
        messages: Array<Record<string, unknown>>;
      };
      expect(body.messages).toEqual([
        { role: 'user', content: 'Check status.' },
        {
          role: 'assistant',
          content: null,
          tool_calls: [
            {
              id: 'call-1',
              type: 'function',
              function: { name: 'account.status', arguments: '{"verbose":true}' },
            },
          ],
        },
        { role: 'tool', tool_call_id: 'call-1', content: '{"status":"ok"}' },
      ]);
      return new Response(
        JSON.stringify({
          choices: [{ finish_reason: 'stop', message: { content: 'Status is OK.' } }],
        }),
        { status: 200 },
      );
    });
    const provider = new AlibabaModelStudioProvider({ ...options, fetchImpl });

    await expect(
      provider.generate('qwen-plus', {
        input: 'Check status.',
        correlationId: 'request-1',
        continuation: [
          {
            role: 'assistant-tool-calls',
            toolCalls: [{ id: 'call-1', name: 'account.status', input: { verbose: true } }],
          },
          { role: 'tool-result', toolCallId: 'call-1', content: '{"status":"ok"}' },
        ],
      }),
    ).resolves.toMatchObject({
      outputText: 'Status is OK.',
      finishReason: 'completed',
    });
  });

  it('rejects an empty assistant response', async () => {
    const fetchImpl: typeof fetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            choices: [{ finish_reason: 'stop', message: { content: null } }],
          }),
          { status: 200 },
        ),
    );
    const provider = new AlibabaModelStudioProvider({ ...options, fetchImpl });

    await expect(provider.generate('qwen-plus', { input: 'hello', correlationId: 'request-1' })).rejects.toThrow(
      'empty assistant response',
    );
  });

  it('rejects malformed tool-call arguments', async () => {
    const fetchImpl: typeof fetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                finish_reason: 'tool_calls',
                message: {
                  content: null,
                  tool_calls: [{ id: 'call-1', function: { name: 'account.status', arguments: '{' } }],
                },
              },
            ],
          }),
          { status: 200 },
        ),
    );
    const provider = new AlibabaModelStudioProvider({ ...options, fetchImpl });

    await expect(provider.generate('qwen-plus', { input: 'hello', correlationId: 'request-1' })).rejects.toThrow(
      'invalid tool-call JSON',
    );
  });
});
