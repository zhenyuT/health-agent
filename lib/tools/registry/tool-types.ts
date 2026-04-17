export interface ToolContext {
  user_id: string;
  session_id?: string;
}

export interface ToolDefinition<TInput, TOutput> {
  name: string;
  description: string;
  invoke: (input: TInput, context: ToolContext) => Promise<TOutput>;
}
