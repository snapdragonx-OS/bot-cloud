import {
  MAX_AI_VIDEO_BYTES,
  SUPPORTED_AI_VIDEO_MIME_TYPES,
  type AiProvider,
  type AiProviderRequest,
  type AiProviderResponse,
} from '../ai-provider-gateway.js';

export interface AlibabaModelStudioProviderOptions {
  readonly apiKey: string;
  readonly baseUrl: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: typeof fetch;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`Alibaba Model Studio response is missing ${field}.`);
  }
  return value;
}

/**
 * Alibaba Cloud Model Studio adapter using its OpenAI-compatible Chat
 * Completions endpoint. API credentials and region/workspace URL are injected
 * by the deployment; neither is stored in source code.
 */
export class AlibabaModelStudioProvider implements AiProvider {
  readonly providerId = 'alibaba-cloud';

  private readonly apiKey: string;
  private readonly endpoint: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: AlibabaModelStudioProviderOptions) {
    this.apiKey = options.apiKey.trim();
    if (!this.apiKey) throw new Error('Alibaba Model Studio API key is required.');

    let baseUrl: URL;
    try {
      baseUrl = new URL(options.baseUrl);
    } catch {
      throw new Error('Alibaba Model Studio base URL is invalid.');
    }

    if (baseUrl.protocol !== 'https:' || baseUrl.username || baseUrl.password || baseUrl.search || baseUrl.hash) {
      throw new Error('Alibaba Model Studio base URL must be HTTPS without credentials, query, or fragment.');
    }

    this.endpoint = new URL('chat/completions', `${baseUrl.toString().replace(/\/+$/, '')}/`).toString();
    this.timeoutMs = options.timeoutMs ?? 60_000;
    if (!Number.isInteger(this.timeoutMs) || this.timeoutMs < 1_000 || this.timeoutMs > 120_000) {
      throw new Error('Alibaba Model Studio timeout must be between 1000 and 120000 milliseconds.');
    }
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async generate(model: string, request: AiProviderRequest): Promise<AiProviderResponse> {
    if (!model.trim()) throw new Error('AI model identifier is required.');

    const messages: Array<Record<string, unknown>> = [];
    if (request.instructions?.trim()) {
      messages.push({ role: 'system', content: request.instructions });
    }
    const hasImages = Boolean(request.images?.length);
    const hasVideos = Boolean(request.videos?.length);
    if (hasImages && hasVideos) throw new Error('A single AI request cannot mix image and video attachments.');
    if ((request.videos?.length ?? 0) > 1) throw new Error('Only one video attachment is supported per request.');

    if (hasImages) {
      const content: Array<Record<string, unknown>> = [
        { type: 'text', text: request.input },
        ...(request.images ?? []).map((img) => ({
          type: 'image_url',
          image_url: { url: `data:${img.mimeType};base64,${img.data.toString('base64')}` },
        })),
      ];
      messages.push({ role: 'user', content });
    } else if (hasVideos) {
      const video = request.videos![0]!;
      const mimeType = video.mimeType.split(';', 1)[0]?.trim().toLowerCase() ?? '';
      if (!SUPPORTED_AI_VIDEO_MIME_TYPES.includes(mimeType as (typeof SUPPORTED_AI_VIDEO_MIME_TYPES)[number])) {
        throw new Error('Unsupported video MIME type for visual understanding.');
      }
      if (!Buffer.isBuffer(video.data) || video.data.length === 0 || video.data.length > MAX_AI_VIDEO_BYTES) {
        throw new Error('Video exceeds the supported local Base64 input limit.');
      }
      const content: Array<Record<string, unknown>> = [
        {
          type: 'video_url',
          video_url: { url: `data:${mimeType};base64,${video.data.toString('base64')}` },
          fps: 1,
        },
        { type: 'text', text: request.input },
      ];
      messages.push({ role: 'user', content });
    } else {
      messages.push({ role: 'user', content: request.input });
    }

    for (const item of request.continuation ?? []) {
      if (item.role === 'assistant-tool-calls') {
        messages.push({
          role: 'assistant',
          content: null,
          tool_calls: item.toolCalls.map((call) => ({
            id: call.id,
            type: 'function',
            function: { name: call.name, arguments: JSON.stringify(call.input) },
          })),
        });
      } else {
        messages.push({
          role: 'tool',
          tool_call_id: item.toolCallId,
          content: item.content,
        });
      }
    }

    const body: Record<string, unknown> = { model, messages };
    if (request.tools?.length) {
      body.tools = request.tools.map((tool) => ({
        type: 'function',
        function: {
          name: tool.name,
          description: tool.description,
          parameters: tool.parameters,
        },
      }));
    }

    const timeoutSignal = AbortSignal.timeout(this.timeoutMs);
    const signal = request.signal ? AbortSignal.any([timeoutSignal, request.signal]) : timeoutSignal;
    const response = await this.fetchImpl(this.endpoint, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
      signal,
    });

    if (!response.ok) {
      // Do not include provider response bodies: they can contain sensitive data.
      throw new Error(`Alibaba Model Studio request failed with HTTP ${response.status}.`);
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new Error('Alibaba Model Studio returned invalid JSON.');
    }

    if (!isRecord(payload) || !Array.isArray(payload.choices) || !isRecord(payload.choices[0])) {
      throw new Error('Alibaba Model Studio returned an invalid chat completion.');
    }

    const choice = payload.choices[0];
    if (!isRecord(choice.message)) {
      throw new Error('Alibaba Model Studio response is missing the assistant message.');
    }

    const message = choice.message;
    const outputText = typeof message.content === 'string' && message.content.length > 0 ? message.content : undefined;

    const rawToolCalls = message.tool_calls;
    const toolCalls = Array.isArray(rawToolCalls)
      ? rawToolCalls.map((call): AiProviderResponse['toolCalls'][number] => {
          if (!isRecord(call) || !isRecord(call.function)) {
            throw new Error('Alibaba Model Studio returned an invalid tool call.');
          }
          const id = requiredString(call.id, 'tool call id');
          const name = requiredString(call.function.name, 'tool function name');
          const rawArguments = requiredString(call.function.arguments, 'tool arguments');
          let input: unknown;
          try {
            input = JSON.parse(rawArguments);
          } catch {
            throw new Error('Alibaba Model Studio returned invalid tool-call JSON.');
          }
          return { id, name, input };
        })
      : [];

    if (!outputText && toolCalls.length === 0) {
      throw new Error('Alibaba Model Studio returned an empty assistant response.');
    }

    const finishReason =
      choice.finish_reason === 'tool_calls'
        ? 'tool-calls'
        : choice.finish_reason === 'length'
          ? 'max-output'
          : 'completed';

    return {
      ...(outputText ? { outputText } : {}),
      toolCalls,
      finishReason,
      ...(typeof payload.id === 'string' ? { providerRequestId: payload.id } : {}),
    };
  }
}
