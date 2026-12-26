import type {
  AiProviderContinuationMessage,
  type AiProviderGateway,
  type AiProviderRequest,
  type AiProviderResponse,
  type AiProviderRoute,
  type AiProviderToolCall,
} from './ai-provider-gateway.js';
import type { ToolExecutionRegistry, ToolExecutionContext } from './tool-execution-registry.js';

export interface AiToolOrchestratorOptions {
  readonly maxToolRounds?: number;
  readonly maxToolCallsPerRound?: number;
}

export interface AiToolExecutionRecord {
  readonly toolCallId: string;
  readonly name: string;
  readonly result: unknown;
}

export interface AiToolOrchestrationResult {
  readonly response: AiProviderResponse;
  readonly toolExecutions: readonly AiToolExecutionRecord[];
  readonly limitReached: boolean;
}

/**
 * Runs bounded model/tool cycles. Every proposed call is checked by the
 * registry against the actor role and the registered Zod input schema.
 * Message content and tool results remain in this in-memory invocation.
 */
export class AiToolOrchestrator {
  private readonly maxToolRounds: number;
  private readonly maxToolCallsPerRound: number;

  constructor(
    private readonly providerGateway: AiProviderGateway,
    private readonly toolRegistry: ToolExecutionRegistry,
    options: AiToolOrchestratorOptions = {},
  ) {
    this.maxToolRounds = options.maxToolRounds ?? 4;
    this.maxToolCallsPerRound = options.maxToolCallsPerRound ?? 8;

    if (!Number.isInteger(this.maxToolRounds) || this.maxToolRounds < 1 || this.maxToolRounds > 8) {
      throw new Error('Maximum tool rounds must be between 1 and 8.');
    }
    if (
      !Number.isInteger(this.maxToolCallsPerRound) ||
      this.maxToolCallsPerRound < 1 ||
      this.maxToolCallsPerRound > 16
    ) {
      throw new Error('Maximum tool calls per round must be between 1 and 16.');
    }
  }

  async run(
    route: AiProviderRoute,
    request: AiProviderRequest,
    context: ToolExecutionContext,
  ): Promise<AiToolOrchestrationResult> {
    if (!request.input.trim()) throw new Error('AI input is required.');
    if (!context.correlationId.trim() || !context.accountId.trim()) {
      throw new Error('Tool execution context is incomplete.');
    }

    const availableTools = this.toolRegistry.listAvailableDefinitions(context.actorRole);
    const providerRequest: AiProviderRequest = {
      ...request,
      tools: availableTools,
      continuation: [],
    };
    const continuation: AiProviderContinuationMessage[] = [];
    const executedCallIds = new Set<string>();
    const toolExecutions: AiToolExecutionRecord[] = [];

    for (let round = 0; round < this.maxToolRounds; round += 1) {
      const response = await this.providerGateway.generate(route, {
        ...providerRequest,
        continuation,
      });

      if (response.toolCalls.length === 0) {
        return { response, toolExecutions, limitReached: false };
      }

      if (response.toolCalls.length > this.maxToolCallsPerRound) {
        throw new Error('AI provider exceeded the maximum tool calls per round.');
      }

      const currentCalls: AiProviderToolCall[] = response.toolCalls.map((call) => {
        if (
          typeof call.id !== 'string' ||
          !call.id.trim() ||
          typeof call.name !== 'string' ||
          !call.name.trim()
        ) {
          throw new Error('AI provider returned an invalid tool call.');
        }
        if (executedCallIds.has(call.id)) {
          throw new Error('AI provider repeated a tool call identifier.');
        }
        executedCallIds.add(call.id);
        return call;
      });

      continuation.push({ role: 'assistant-tool-calls' as const, toolCalls: currentCalls });

      for (const call of currentCalls) {
        const result = await this.toolRegistry.execute(call.name, call.input, context);
        toolExecutions.push({ toolCallId: call.id, name: call.name, result });
        let serializedResult: string;
        try {
          serializedResult = JSON.stringify(result) ?? 'null';
        } catch {
          throw new Error('Tool returned a result that cannot be passed to the AI provider.');
        }
        continuation.push({
          role: 'tool-result' as const,
          toolCallId: call.id,
          content: serializedResult,
        });
      }
    }

    return {
      response: {
        toolCalls: [],
        finishReason: 'max-output',
      },
      toolExecutions,
      limitReached: true,
    };
  }
}
