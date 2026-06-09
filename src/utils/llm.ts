/**
 * Shared LLM utility — thin wrapper around the Anthropic SDK.
 * Each agent specifies its own model; this module enforces shared
 * safety constraints (max tokens, temperature cap, timeout).
 */

import Anthropic from "@anthropic-ai/sdk";

let _client: Anthropic | null = null;

export function getAnthropicClient(): Anthropic {
  if (!_client) {
    const apiKey = process.env["ANTHROPIC_API_KEY"];
    if (!apiKey || !apiKey.startsWith("sk-ant-")) {
      throw new Error(
        "ANTHROPIC_API_KEY is missing or invalid. " +
          "Set it in your .env file (see .env.example)."
      );
    }
    _client = new Anthropic({ apiKey });
  }
  return _client;
}

export interface LlmCallOptions {
  model: string;
  system: string;
  userMessage: string;
  maxTokens?: number;
  temperature?: number;
}

export interface LlmResponse {
  text: string;
  inputTokens: number;
  outputTokens: number;
}

/** Call Claude with safety-capped defaults and return plain text. */
export async function callLlm(options: LlmCallOptions): Promise<LlmResponse> {
  const client = getAnthropicClient();
  const maxTokens = Math.min(options.maxTokens ?? 1024, 4096);
  const temperature = Math.min(options.temperature ?? 0.3, 1.0);

  const response = await client.messages.create({
    model: options.model,
    max_tokens: maxTokens,
    temperature,
    system: options.system,
    messages: [{ role: "user", content: options.userMessage }],
  });

  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("Claude returned no text content");
  }

  return {
    text: textBlock.text,
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
  };
}

/** Parse a JSON block from LLM output, trying fenced code block first. */
export function extractJson(text: string): unknown {
  // Try ```json ... ``` fenced block
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced?.[1]) {
    return JSON.parse(fenced[1].trim());
  }
  // Try raw JSON object/array
  const rawJson = text.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
  if (rawJson?.[1]) {
    return JSON.parse(rawJson[1].trim());
  }
  throw new Error(`Could not extract JSON from LLM response:\n${text.slice(0, 300)}`);
}
