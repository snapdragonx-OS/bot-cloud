import type { BotCloudRole } from '@bot-cloud/contracts';
import { z } from 'zod';

export interface ToolExecutionContext {
  readonly accountId: string;
  readonly actorRole: BotCloudRole;
  readonly correlationId: string;
}

export interface ToolDefinition<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly allowedRoles: readonly BotCloudRole[];
  readonly inputSchema: z.ZodType<TInput>;
  readonly execute: (input: TInput, context: ToolExecutionContext) => Promise<TOutput>;
}

interface RegisteredTool {
  readonly allowedRoles: readonly BotCloudRole[];
  readonly inputSchema: z.ZodType<unknown>;
  readonly execute: (input: unknown, context: ToolExecutionContext) => Promise<unknown>;
}

export class ToolExecutionRegistry {
  private readonly tools = new Map<string, RegisteredTool>();

  register<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): void {
    if (!/^[a-z][a-z0-9.-]{1,63}$/.test(definition.name)) {
      throw new Error('Tool name is invalid.');
    }
    if (this.tools.has(definition.name)) {
      throw new Error('Tool is already registered.');
    }
    if (definition.allowedRoles.length === 0) {
      throw new Error('Tool must declare at least one allowed role.');
    }

    this.tools.set(definition.name, {
      allowedRoles: [...definition.allowedRoles],
      inputSchema: definition.inputSchema,
      execute: async (input, context) => definition.execute(input as TInput, context),
    });
  }

  listAvailableTools(role: BotCloudRole): readonly string[] {
    return [...this.tools.entries()]
      .filter(([, tool]) => tool.allowedRoles.includes(role))
      .map(([name]) => name)
      .sort();
  }

  async execute(
    name: string,
    input: unknown,
    context: ToolExecutionContext,
  ): Promise<unknown> {
    const tool = this.tools.get(name);
    if (!tool) throw new Error('Tool is not registered.');

    if (!tool.allowedRoles.includes(context.actorRole)) {
      throw new Error('Actor is not authorized to execute this tool.');
    }

    const parsed = tool.inputSchema.safeParse(input);
    if (!parsed.success) {
      throw new Error('Tool input does not match the registered schema.');
    }

    return tool.execute(parsed.data, context);
  }
}
