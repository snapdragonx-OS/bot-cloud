import type { RuntimeEnvironment } from '@bot-cloud/config';
import {
  AiProviderGateway,
  AiToolOrchestrator,
  AlibabaModelStudioProvider,
  ToolExecutionRegistry,
} from '@bot-cloud/server-core';

export class AiRuntimeService {
  readonly providerGateway = new AiProviderGateway();
  readonly toolRegistry = new ToolExecutionRegistry();
  readonly orchestrator = new AiToolOrchestrator(this.providerGateway, this.toolRegistry);
  readonly isConfigured: boolean;

  constructor(environment: RuntimeEnvironment) {
    const apiKey = environment.DASHSCOPE_API_KEY;
    const baseUrl = environment.ALIBABA_MODEL_STUDIO_BASE_URL;
    const model = environment.ALIBABA_MODEL_STUDIO_MODEL;

    if (apiKey && baseUrl && model) {
      this.providerGateway.register(
        new AlibabaModelStudioProvider({
          apiKey,
          baseUrl,
        }),
      );
      this.defaultRoute = { providerId: 'alibaba-cloud', model };
      this.isConfigured = true;
    } else {
      this.defaultRoute = undefined;
      this.isConfigured = false;
    }
  }

  private readonly defaultRoute:
    | { readonly providerId: string; readonly model: string }
    | undefined;

  get route(): { readonly providerId: string; readonly model: string } {
    if (!this.defaultRoute) {
      throw new Error('AI provider is not configured for this deployment.');
    }
    return this.defaultRoute;
  }
}
