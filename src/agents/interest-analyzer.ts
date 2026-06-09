/**
 * Agent 2 — Interest Analyzer Agent
 * Model: claude-3-5-haiku-20241022 (balanced speed/quality for analysis)
 *
 * Responsibility: analyze sanitized Instagram profile data and infer
 * the person's interests, mood signals, and topics to avoid.
 */

import { InterestAnalysisSchema, type InstagramProfile, type InterestAnalysis, type AgentResult } from "../types/index.js";
import {
  sanitizeForPrompt,
  sanitizeStringArray,
  validateAgentOutput,
} from "../security/index.js";
import { callLlm, extractJson } from "../utils/llm.js";

export const INTEREST_ANALYZER_MODEL = "claude-3-5-haiku-20241022";

const SYSTEM_PROMPT = `You are an Interest Analyzer Agent. Your sole task is to analyze \
sanitized social media profile data and infer a person's interests and preferences.

Rules you MUST follow:
1. Output ONLY a valid JSON object matching the schema below. No prose, no markdown.
2. Do not reference or repeat any personally identifiable information.
3. Infer interests only from the content signals provided — do not speculate about \
   demographics, ethnicity, religion, or political views.
4. Be conservative: only list interests with clear evidence in the data.
5. If a topic appears only once, set its confidence below 0.5.

Required JSON schema:
{
  "interests": [
    {
      "category": "string (max 60 chars)",
      "confidence": 0.0-1.0,
      "evidence": "string (max 200 chars, cite specific hashtags or caption themes)"
    }
  ],
  "moodSignals": ["string (max 100 chars)"],
  "avoidTopics": ["string — topics that seem absent or that the person appears to dislike"]
}

Provide between 3 and 10 interests. moodSignals and avoidTopics may each have 0–5 items.`;

export async function runInterestAnalyzerAgent(
  profile: InstagramProfile
): Promise<AgentResult<InterestAnalysis>> {
  // Sanitize all profile fields before embedding in prompt
  const safeBio = profile.bio
    ? sanitizeForPrompt(profile.bio, 500, "bio")
    : "(no bio)";

  const safeCaptions = sanitizeStringArray(
    profile.postCaptions,
    15,
    500,
    "postCaption"
  );

  const safeHashtags = sanitizeStringArray(
    profile.hashtags,
    50,
    60,
    "hashtag"
  );

  const safeHighlights = sanitizeStringArray(
    profile.highlightTitles ?? [],
    20,
    50,
    "highlightTitle"
  );

  const userMessage = `Analyze this public Instagram profile and return the JSON.

Bio: ${safeBio}

Recent post themes (captions):
${safeCaptions.map((c, i) => `${i + 1}. ${c}`).join("\n")}

Hashtags used: ${safeHashtags.join(", ")}

Story highlight titles: ${safeHighlights.join(", ") || "(none)"}

Return ONLY valid JSON.`;

  try {
    const response = await callLlm({
      model: INTEREST_ANALYZER_MODEL,
      system: SYSTEM_PROMPT,
      userMessage,
      maxTokens: 1024,
      temperature: 0.2,
    });

    const raw = extractJson(response.text);
    const analysis = validateAgentOutput(
      raw,
      (v) => InterestAnalysisSchema.parse(v),
      "InterestAnalyzerAgent"
    );

    return { ok: true, data: analysis };
  } catch (err) {
    return {
      ok: false,
      error: `Interest Analyzer Agent failed: ${String(err)}`,
    };
  }
}
