import type { ToolDefinition } from "@/lib/tools/registry/tool-types";
import { TOOL_INPUT_SCHEMAS } from "@/lib/tools/registry/tool-schemas";

export class ToolRegistry {
  private readonly tools = new Map<string, ToolDefinition<unknown, unknown>>();

  register<TInput, TOutput>(tool: ToolDefinition<TInput, TOutput>) {
    this.tools.set(tool.name, tool as ToolDefinition<unknown, unknown>);
  }

  get<TInput, TOutput>(name: string) {
    const tool = this.tools.get(name);
    if (!tool) {
      throw new Error(`Tool not found: ${name}`);
    }

    return tool as ToolDefinition<TInput, TOutput>;
  }

  list() {
    return Array.from(this.tools.values()).map((tool) => ({
      name: tool.name,
      description: tool.description,
      input_schema: TOOL_INPUT_SCHEMAS[tool.name] ?? null,
    }));
  }
}
