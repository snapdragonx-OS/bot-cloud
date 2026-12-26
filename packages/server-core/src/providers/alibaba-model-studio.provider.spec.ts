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
