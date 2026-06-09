/**
 * Agent 3 — Movie/Show Recommender Agent
 * Model: claude-sonnet-4-5 (highest quality for the creative recommendation)
 *
 * Responsibility: synthesize inferred interests into a single, well-reasoned
 * Friday-evening show or movie recommendation.
 */

import {
  ShowRecommendationSchema,
  type InterestAnalysis,
  type ShowRecommendation,
  type AgentResult,
} from "../types/index.js";
import { validateAgentOutput } from "../security/index.js";
import { callLlm, extractJson } from "../utils/llm.js";

export const RECOMMENDER_MODEL = "claude-sonnet-4-5";

const SYSTEM_PROMPT = `You are a Movie/Show Recommender Agent specializing in \
Friday-evening entertainment picks. You receive analyzed interests and return \
one single, highly personalized recommendation.

Rules you MUST follow:
1. Output ONLY a valid JSON object matching the schema below. No prose, no markdown.
2. Choose a real movie or series with verifiable existence (title, year).
3. The recommendation must be plausible for Netflix, HBO/Max, or Prime Video.
4. Strongly prefer titles from the last 10 years unless the interest signals \
   clearly point toward classics.
5. Respect the "avoidTopics" list — never recommend content heavily featuring them.
6. Friday-evening tone: engaging, not too heavy, rewatchable or discussion-worthy.
7. Keep synopsis under 400 characters. whyRecommended under 300 characters.

Required JSON schema:
{
  "title": "string",
  "type": "movie" | "series",
  "year": number,
  "genres": ["string"],
  "synopsis": "string",
  "whyRecommended": "string — connect specifically to inferred interests",
  "imdbId": "ttXXXXXXX (optional but preferred)"
}`;

export async function runRecommenderAgent(
  analysis: InterestAnalysis
): Promise<AgentResult<ShowRecommendation>> {
  const interestSummary = analysis.interests
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 8)
    .map((i) => `- ${i.category} (confidence: ${i.confidence.toFixed(2)}): ${i.evidence}`)
    .join("\n");

  const moodSummary =
    analysis.moodSignals.length > 0
      ? analysis.moodSignals.join(", ")
      : "no specific mood signals";

  const avoidSummary =
    analysis.avoidTopics.length > 0
      ? analysis.avoidTopics.join(", ")
      : "none";

  const userMessage = `Based on these inferred interests, recommend a Friday-evening show or movie.

INTERESTS:
${interestSummary}

MOOD SIGNALS: ${moodSummary}

TOPICS TO AVOID: ${avoidSummary}

Pick ONE recommendation and return ONLY valid JSON.`;

  try {
    const response = await callLlm({
      model: RECOMMENDER_MODEL,
      system: SYSTEM_PROMPT,
      userMessage,
      maxTokens: 768,
      temperature: 0.7,
    });

    const raw = extractJson(response.text);
    const recommendation = validateAgentOutput(
      raw,
      (v) => ShowRecommendationSchema.parse(v),
      "RecommenderAgent"
    );

    return { ok: true, data: recommendation };
  } catch (err) {
    return {
      ok: false,
      error: `Recommender Agent failed: ${String(err)}`,
    };
  }
}
