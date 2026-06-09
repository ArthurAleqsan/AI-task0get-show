/**
 * Coordinator (Orchestrator)
 *
 * Runs the 4 agents in a strict sequential pipeline:
 *
 *   [Instagram Scanner] → [Interest Analyzer] → [Recommender] → [Streaming Availability]
 *
 * The coordinator owns:
 *  - MCP client lifecycle (connect / disconnect)
 *  - Pipeline execution and error propagation
 *  - Final report assembly
 *  - Progress callbacks for the CLI spinner
 */

import { McpClient } from "../mcp/client.js";
import { runInstagramScannerAgent } from "../agents/instagram-scanner.js";
import { runInterestAnalyzerAgent } from "../agents/interest-analyzer.js";
import { runRecommenderAgent } from "../agents/recommender.js";
import { runStreamingAvailabilityAgent } from "../agents/streaming-availability.js";
import type { FinalReport } from "../types/index.js";

export type PipelineStep =
  | "instagram_scan"
  | "interest_analysis"
  | "recommendation"
  | "streaming_check"
  | "done";

export type ProgressCallback = (step: PipelineStep, detail?: string) => void;

export interface CoordinatorOptions {
  username: string;
  onProgress?: ProgressCallback;
}

export interface CoordinatorResult {
  ok: true;
  report: FinalReport;
  models: Record<string, string>;
}

export interface CoordinatorError {
  ok: false;
  step: PipelineStep;
  error: string;
}

export type CoordinatorOutput = CoordinatorResult | CoordinatorError;

// Model registry — one source of truth for which model each agent uses
const AGENT_MODELS = {
  instagramScanner: "claude-haiku-4-5",
  interestAnalyzer: "claude-3-5-haiku-20241022",
  recommender: "claude-sonnet-4-5",
  streamingAvailability: "claude-haiku-4-5",
};

export async function runCoordinator(
  options: CoordinatorOptions
): Promise<CoordinatorOutput> {
  const { username, onProgress } = options;
  const mcpClient = new McpClient();

  try {
    // ── Step 1: Instagram Scanner ─────────────────────────────────────────────
    onProgress?.("instagram_scan", `@${username}`);
    const scanResult = await runInstagramScannerAgent(username, mcpClient);

    if (!scanResult.ok) {
      return { ok: false, step: "instagram_scan", error: scanResult.error };
    }

    const profile = scanResult.data;

    // ── Step 2: Interest Analyzer ─────────────────────────────────────────────
    onProgress?.("interest_analysis");
    const analysisResult = await runInterestAnalyzerAgent(profile);

    if (!analysisResult.ok) {
      return { ok: false, step: "interest_analysis", error: analysisResult.error };
    }

    const interests = analysisResult.data;

    // ── Step 3: Recommender ───────────────────────────────────────────────────
    onProgress?.("recommendation");
    const recommendResult = await runRecommenderAgent(interests);

    if (!recommendResult.ok) {
      return { ok: false, step: "recommendation", error: recommendResult.error };
    }

    const recommendation = recommendResult.data;

    // ── Step 4: Streaming Availability ────────────────────────────────────────
    onProgress?.("streaming_check", recommendation.title);
    const streamingResult = await runStreamingAvailabilityAgent(recommendation, mcpClient);

    if (!streamingResult.ok) {
      return { ok: false, step: "streaming_check", error: streamingResult.error };
    }

    const streamingCheck = streamingResult.data;

    // ── Assemble final report ─────────────────────────────────────────────────
    onProgress?.("done");

    const report: FinalReport = {
      username,
      profile,
      interests,
      recommendation,
      streaming: streamingCheck.availability,
      generatedAt: new Date().toISOString(),
    };

    return {
      ok: true,
      report,
      models: AGENT_MODELS,
    };
  } finally {
    // Always clean up the MCP child process
    await mcpClient.disconnect().catch(() => {});
  }
}
