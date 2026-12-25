export type SupportedLocale = "id" | "en";

export interface CurrentInputReasoningRequest {
  readonly input: string;
  readonly locale: SupportedLocale;
}

export type ToolSelection =
  | {
      readonly kind: "tool";
      readonly toolName: string;
      readonly arguments: Readonly<Record<string, unknown>>;
    }
  | {
      readonly kind: "no-tool";
    };

/**
 * The provider sees only the current input and the minimum approved context.
 * Conversation history and persistent memory are intentionally absent.
 */
export interface ReasoningProvider {
  selectTool(
    request: CurrentInputReasoningRequest
  ): Promise<ToolSelection>;
}
