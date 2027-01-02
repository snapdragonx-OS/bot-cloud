export interface AiProviderTool {
  readonly name: string;
  readonly description: string;
  readonly parameters: Readonly<Record<string, unknown>>;
}

export type AiProviderContinuationMessage =
  | {
      readonly role: 'assistant-tool-calls';
      readonly toolCalls: readonly AiProviderToolCall[];
    }
  | {
      readonly role: 'tool-result';
      readonly toolCallId: string;
      readonly content: string;
    };

export interface AiProviderImageInput {
  readonly data: Buffer;
  readonly mimeType: string;
}

/** Maximum local video size accepted by the provider's Base64 input method (< 7 MB). */
export const MAX_AI_VIDEO_BYTES = 7_000_000 - 1;
export const SUPPORTED_AI_VIDEO_MIME_TYPES = [
  'video/mp4',
  'video/quicktime',
  'video/x-msvideo',
  'video/x-matroska',
  'video/x-flv',
  'video/x-ms-wmv',
] as const;

/** Transient video payload; implementations must not persist the supplied bytes. */
export interface AiProviderVideoInput {
  readonly data: Buffer;
  readonly mimeType: string;
}

/** Bounded transient audio payload for speech-content understanding. */
export const MAX_AI_AUDIO_BYTES = 7_000_000;
export const SUPPORTED_AI_AUDIO_FORMATS = [
  'aac',
  'amr',
  'flac',
  'm4a',
  'mp3',
  'ogg',
  'opus',
  'wav',
  'webm',
  'wma',
] as const;

export interface AiProviderAudioInput {
  readonly data: Buffer;
  readonly mimeType: string;
  readonly format: (typeof SUPPORTED_AI_AUDIO_FORMATS)[number];
}

/** PDF input is transient and must never be persisted by a provider adapter. */
export const MAX_AI_DOCUMENT_BYTES = 7_000_000 - 1;
export const MAX_AI_DOCUMENT_PAGES = 50;
export const SUPPORTED_AI_DOCUMENT_MIME_TYPES = ['application/pdf'] as const;

export interface AiProviderDocumentInput {
  readonly data: Buffer;
  readonly mimeType: (typeof SUPPORTED_AI_DOCUMENT_MIME_TYPES)[number];
  readonly filename: string;
  readonly pageCount: number;
}

export interface AiProviderRequest {
  /** The current request only; providers must not persist this payload. */
  readonly input: string;
  readonly instructions?: string;
  readonly correlationId: string;
  readonly signal?: AbortSignal;
  readonly images?: readonly AiProviderImageInput[];
  readonly videos?: readonly AiProviderVideoInput[];
  readonly audios?: readonly AiProviderAudioInput[];
  readonly documents?: readonly AiProviderDocumentInput[];
  readonly tools?: readonly AiProviderTool[];
  readonly continuation?: readonly AiProviderContinuationMessage[];
}

export interface AiProviderToolCall {
  readonly id: string;
  readonly name: string;
  readonly input: unknown;
}

export interface AiProviderResponse {
  readonly outputText?: string;
  readonly toolCalls: readonly AiProviderToolCall[];
  readonly finishReason: 'completed' | 'tool-calls' | 'max-output';
  readonly providerRequestId?: string;
}

export interface AiProvider {
  /** Stable provider key, independent of model identifiers. */
  readonly providerId: string;
  generate(model: string, request: AiProviderRequest): Promise<AiProviderResponse>;
}

export interface AiProviderRoute {
  readonly providerId: string;
  readonly model: string;
}

/**
 * Provider-neutral gateway. Routing is explicit so application code does not
 * depend on provider SDKs or model-specific request formats.
 */
export class AiProviderGateway {
  private readonly providers = new Map<string, AiProvider>();

  register(provider: AiProvider): void {
    if (!/^[a-z][a-z0-9-]{1,31}$/.test(provider.providerId)) {
      throw new Error('AI provider identifier is invalid.');
    }
    if (this.providers.has(provider.providerId)) {
      throw new Error('AI provider is already registered.');
    }
    this.providers.set(provider.providerId, provider);
  }

  listProviders(): readonly string[] {
    return [...this.providers.keys()].sort();
  }

  async generate(route: AiProviderRoute, request: AiProviderRequest): Promise<AiProviderResponse> {
    if (!route.model.trim()) {
      throw new Error('AI model identifier is required.');
    }

    const provider = this.providers.get(route.providerId);
    if (!provider) {
      throw new Error('AI provider is not registered.');
    }

    return provider.generate(route.model, request);
  }
}
