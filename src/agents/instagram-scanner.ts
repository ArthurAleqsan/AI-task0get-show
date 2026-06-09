/**
 * Agent 1 — Instagram Scanner Agent
 * Model: claude-haiku-4-5 (fast, cheap — just fetches & validates data)
 *
 * Responsibility: retrieve public Instagram profile data via the MCP tool
 * and return a validated, sanitized InstagramProfile object.
 * No LLM inference here — purely data acquisition.
 */

import { InstagramProfileSchema, type InstagramProfile, type AgentResult } from "../types/index.js";
import { sanitizeUsername, validateAgentOutput } from "../security/index.js";
import type { McpClient } from "../mcp/client.js";

export const INSTAGRAM_SCANNER_MODEL = "claude-haiku-4-5";

export async function runInstagramScannerAgent(
  rawUsername: string,
  mcpClient: McpClient
): Promise<AgentResult<InstagramProfile>> {
  let username: string;
  try {
    username = sanitizeUsername(rawUsername);
  } catch (err) {
    return { ok: false, error: `Username validation failed: ${String(err)}` };
  }

  try {
    const raw = await mcpClient.getInstagramProfile(username);

    // Validate output shape with Zod before passing downstream
    const profile = validateAgentOutput(
      raw,
      (v) => InstagramProfileSchema.parse(v),
      "InstagramScannerAgent"
    );

    if (!profile.isPublic) {
      return {
        ok: false,
        error: `@${username} has a private profile. Only public profiles can be analyzed.`,
      };
    }

    return { ok: true, data: profile };
  } catch (err) {
    return {
      ok: false,
      error: `Instagram Scanner Agent failed: ${String(err)}`,
    };
  }
}
