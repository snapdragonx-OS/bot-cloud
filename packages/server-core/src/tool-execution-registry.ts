import type { BotCloudRole } from '@bot-cloud/contracts';
import { z } from 'zod';

export type ToolRiskLevel = 'low' | 'high';

export class ToolConfirmationRequiredError extends Error {
  constructor(readonly toolName: string) {
    super(`Tool "${toolName}" is classified as high-risk and requires explicit user confirmation.`);
    this.name = 'ToolConfirmationRequiredError';
  }
}

export interface ToolExecutionContext {
  readonly accountId: string;
  readonly actorRole: BotCloudRole;
  readonly correlationId: string;
  /** Optional per-request tool allowlist; an empty list disables all tools. */
  readonly allowedToolNames?: readonly string[];
  /** Trusted backend confirmation for high-risk tool execution (never supplied by AI). */
  readonly userConfirmed?: boolean;
}

export interface ToolDefinition<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  readonly allowedRoles: readonly BotCloudRole[];
  readonly riskLevel?: ToolRiskLevel;
  readonly inputSchema: z.ZodType<TInput>;
  readonly execute: (input: TInput, context: ToolExecutionContext) => Promise<TOutput>;
}

export interface AvailableToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly parameters: Readonly<Record<string, unknown>>;
}

interface RegisteredTool {
  readonly description: string;
  readonly allowedRoles: readonly BotCloudRole[];
  readonly riskLevel: ToolRiskLevel;
  readonly inputSchema: z.ZodType<unknown>;
  readonly execute: (input: unknown, context: ToolExecutionContext) => Promise<unknown>;
}

export class ToolExecutionRegistry {
  private readonly tools = new Map<string, RegisteredTool>();

  register<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): void {
    if (!/^[a-z][a-z0-9.-]{1,63}$/.test(definition.name)) {
      throw new Error('Tool name is invalid.');
    }
    if (!definition.description.trim()) {
      throw new Error('Tool description is required.');
    }
    if (this.tools.has(definition.name)) {
      throw new Error('Tool is already registered.');
    }
    if (definition.allowedRoles.length === 0) {
      throw new Error('Tool must declare at least one allowed role.');
    }
    if (!(definition.inputSchema instanceof z.ZodObject)) {
      throw new Error('Tool input schema must be a Zod object.');
    }

    // Tool calls are untrusted provider input. Enforce strict object parsing
    // centrally so a future tool cannot silently strip unexpected properties.
    const strictInputSchema = definition.inputSchema.strict();

    // AI-DEC-07/08: Tools without explicit risk classification must be rejected.
    if (definition.riskLevel !== 'low' && definition.riskLevel !== 'high') {
      throw new Error('Tool must declare a valid riskLevel ("low" or "high").');
    }

    this.tools.set(definition.name, {
      description: definition.description,
      allowedRoles: [...new Set(definition.allowedRoles)],
      riskLevel: definition.riskLevel,
      inputSchema: strictInputSchema,
      execute: async (input, context) => definition.execute(input as TInput, context),
    });
  }

  listAvailableTools(role: BotCloudRole, allowedToolNames?: readonly string[]): readonly string[] {
    return [...this.tools.entries()]
      .filter(
        ([name, tool]) =>
          tool.allowedRoles.includes(role) && (allowedToolNames === undefined || allowedToolNames.includes(name)),
      )
      .map(([name]) => name)
      .sort();
  }

  listAvailableDefinitions(
    role: BotCloudRole,
    allowedToolNames?: readonly string[],
  ): readonly AvailableToolDefinition[] {
    return [...this.tools.entries()]
      .filter(
        ([name, tool]) =>
          tool.allowedRoles.includes(role) && (allowedToolNames === undefined || allowedToolNames.includes(name)),
      )
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([name, tool]) => ({
        name,
        description: tool.description,
        parameters: z.toJSONSchema(tool.inputSchema) as Record<string, unknown>,
      }));
  }

  async execute(name: string, input: unknown, context: ToolExecutionContext): Promise<unknown> {
    if (!context.accountId.trim() || !context.correlationId.trim()) {
      throw new Error('Tool execution requires authenticated account context and correlation ID.');
    }
    if (context.allowedToolNames !== undefined && !context.allowedToolNames.includes(name)) {
      throw new Error('Tool is not allowed in this AI execution context.');
    }
    const tool = this.tools.get(name);
    if (!tool) throw new Error('Tool is not registered.');

    if (!tool.allowedRoles.includes(context.actorRole)) {
      throw new Error('Actor is not authorized to execute this tool.');
    }
    if (tool.riskLevel !== 'low' && context.userConfirmed !== true) {
      throw new ToolConfirmationRequiredError(name);
    }

    const parsed = tool.inputSchema.safeParse(input);
    if (!parsed.success) {
      throw new Error('Tool input does not match the registered schema.');
    }

    return tool.execute(parsed.data, context);
  }
}
