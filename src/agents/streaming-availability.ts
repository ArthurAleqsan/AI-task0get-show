/**
 * Agent 4 — Streaming Availability Agent
 * Model: claude-haiku-4-5 (fast — just coordinates MCP tool call and summarizes)
 *
 * Responsibility: check if the recommended show is available on Netflix,
 * HBO/Max, or Prime Video, then produce a concise human-readable summary
 * focused on the platforms the user subscribes to (Netflix + HBO/Max).
 */

import {
  StreamingAvailabilitySchema,
  type ShowRecommendation,
  type StreamingAvailability,
  type AgentResult,
} from "../types/index.js";
import { validateAgentOutput } from "../security/index.js";
import type { McpClient } from "../mcp/client.js";

export const STREAMING_AGENT_MODEL = "claude-haiku-4-5";

/** Platforms the user subscribes to — hardcoded per spec */
const USER_SUBSCRIPTIONS: ReadonlySet<string> = new Set(["netflix", "hbo_max"]);

export interface StreamingCheckResult {
  availability: StreamingAvailability;
  /** Platforms where it's available AND user has a subscription */
  subscribedAndAvailable: string[];
  /** Human-readable one-liner for the CLI output */
  summary: string;
}

export async function runStreamingAvailabilityAgent(
  recommendation: ShowRecommendation,
  mcpClient: McpClient
): Promise<AgentResult<StreamingCheckResult>> {
  try {
    const raw = await mcpClient.checkStreamingAvailability(
      recommendation.title,
      recommendation.year,
      recommendation.imdbId
    );

    const availability = validateAgentOutput(
      raw,
      (v) => StreamingAvailabilitySchema.parse(v),
      "StreamingAvailabilityAgent"
    );

    const subscribedAndAvailable = availability.results
      .filter((r) => r.available && USER_SUBSCRIPTIONS.has(r.platform))
      .map((r) => formatPlatformName(r.platform));

    const allAvailable = availability.results
      .filter((r) => r.available)
      .map((r) => formatPlatformName(r.platform));

    let summary: string;

    if (subscribedAndAvailable.length > 0) {
      summary = `✅ Available on ${joinPlatforms(subscribedAndAvailable)} — included in your subscription!`;
    } else if (allAvailable.length > 0) {
      summary =
        `⚠️  Available on ${joinPlatforms(allAvailable)}, ` +
        `but not on your subscriptions (Netflix / HBO Max).`;
    } else {
      summary =
        `❌ Not currently available on Netflix, HBO Max, or Prime Video. ` +
        `Check JustWatch for rental options.`;
    }

    return {
      ok: true,
      data: { availability, subscribedAndAvailable, summary },
    };
  } catch (err) {
    return {
      ok: false,
      error: `Streaming Availability Agent failed: ${String(err)}`,
    };
  }
}

function formatPlatformName(platform: string): string {
  const names: Record<string, string> = {
    netflix: "Netflix",
    hbo_max: "HBO Max",
    prime: "Prime Video",
  };
  return names[platform] ?? platform;
}

function joinPlatforms(platforms: string[]): string {
  if (platforms.length === 1) return platforms[0]!;
  if (platforms.length === 2) return `${platforms[0]} and ${platforms[1]}`;
  const last = platforms[platforms.length - 1];
  return platforms.slice(0, -1).join(", ") + ", and " + last;
}
