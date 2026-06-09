/**
 * Security layer — sanitizes all external inputs before they reach any LLM
 * or downstream agent to prevent prompt injection, data exfiltration, and
 * PII leakage.
 */

// ─── Prompt-injection patterns ────────────────────────────────────────────────

const INJECTION_PATTERNS: RegExp[] = [
  // Jailbreak / role override attempts
  /ignore\s+(all\s+)?(previous|above|prior)\s+(instructions?|prompt)/gi,
  /you\s+are\s+(now\s+)?(a\s+)?(dan|jailbreak|evil|unfiltered)/gi,
  /act\s+as\s+(if\s+you\s+(are|were)\s+)?(a\s+)?(?:different|evil|unrestricted)/gi,
  /pretend\s+(you\s+(are|have\s+no)|there\s+are\s+no)/gi,
  /disregard\s+(your|all)\s+(safety|ethical|previous)/gi,
  /system\s*:\s*/gi,
  /\[system\]/gi,
  /<\s*system\s*>/gi,
  // Delimiter smuggling
  /```[\s\S]{0,20}(system|assistant|human|user)\s*[:>]/gi,
  // SSRF / URL injection in text fields
  /https?:\/\/(?:localhost|127\.|10\.|192\.168\.|0\.0\.0\.0)/gi,
];

// ─── PII patterns (strip before logging / storing) ───────────────────────────

const PII_PATTERNS: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /\b[\w.+-]+@[\w-]+\.[a-z]{2,}\b/gi, replacement: "[EMAIL]" },
  { pattern: /\+?[\d\s()\-\.]{7,15}/g, replacement: "[PHONE]" },
  {
    pattern:
      /\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13})\b/g,
    replacement: "[CARD]",
  },
];

// ─── Public API ───────────────────────────────────────────────────────────────

/** Validate and sanitize a raw Instagram username from CLI input. */
export function sanitizeUsername(raw: string): string {
  // Strip leading @ if provided
  const username = raw.trim().replace(/^@/, "");

  if (!/^[a-zA-Z0-9._]{1,30}$/.test(username)) {
    throw new Error(
      `Invalid Instagram username: "${username}". ` +
        "Usernames may only contain letters, numbers, dots and underscores (max 30 chars)."
    );
  }
  return username;
}

/**
 * Sanitize a free-text string before embedding it into an LLM prompt.
 * Throws if injection is detected; otherwise strips PII and truncates.
 */
export function sanitizeForPrompt(
  text: string,
  maxLength = 2000,
  label = "input"
): string {
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      throw new Error(
        `Prompt-injection attempt detected in ${label}. Input rejected.`
      );
    }
    // Reset stateful regex lastIndex
    pattern.lastIndex = 0;
  }

  let safe = text;
  for (const { pattern, replacement } of PII_PATTERNS) {
    safe = safe.replace(pattern, replacement);
  }

  // Collapse excessive whitespace and truncate
  safe = safe.replace(/\s+/g, " ").trim().slice(0, maxLength);

  return safe;
}

/** Sanitize an array of strings (e.g. post captions, hashtags). */
export function sanitizeStringArray(
  items: string[],
  maxItems: number,
  maxItemLength: number,
  label: string
): string[] {
  return items
    .slice(0, maxItems)
    .map((item) => sanitizeForPrompt(item, maxItemLength, label));
}

/** Strip PII from any string for safe logging (does NOT check injection). */
export function redactForLogging(text: string): string {
  let result = text;
  for (const { pattern, replacement } of PII_PATTERNS) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

/** Ensure that an agent response is safe to pass to the next agent. */
export function validateAgentOutput<T>(
  raw: unknown,
  parse: (v: unknown) => T,
  agentName: string
): T {
  try {
    return parse(raw);
  } catch (err) {
    throw new Error(
      `Agent "${agentName}" returned invalid/unsafe output: ${String(err)}`
    );
  }
}
