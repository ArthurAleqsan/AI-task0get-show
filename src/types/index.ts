import { z } from "zod";

// ─── Instagram profile ────────────────────────────────────────────────────────

export const InstagramProfileSchema = z.object({
  username: z.string().max(30),
  bio: z.string().max(500).optional(),
  postCaptions: z.array(z.string().max(2200)).max(20),
  hashtags: z.array(z.string().max(100)).max(100),
  highlightTitles: z.array(z.string().max(50)).max(30),
  followingCategories: z.array(z.string().max(80)).max(50).optional(),
  isPublic: z.boolean(),
  source: z.enum(["live", "mock"]),
});
export type InstagramProfile = z.infer<typeof InstagramProfileSchema>;

// ─── Interests ───────────────────────────────────────────────────────────────

export const InterestSchema = z.object({
  category: z.string().max(60),
  confidence: z.number().min(0).max(1),
  evidence: z.string().max(200),
});
export type Interest = z.infer<typeof InterestSchema>;

export const InterestAnalysisSchema = z.object({
  interests: z.array(InterestSchema).min(1).max(15),
  moodSignals: z.array(z.string().max(100)).max(10),
  avoidTopics: z.array(z.string().max(100)).max(10),
});
export type InterestAnalysis = z.infer<typeof InterestAnalysisSchema>;

// ─── Show recommendation ──────────────────────────────────────────────────────

export const ShowRecommendationSchema = z.object({
  title: z.string().max(120),
  type: z.enum(["movie", "series"]),
  year: z.number().int().min(1900).max(2030),
  genres: z.array(z.string().max(40)).min(1).max(5),
  synopsis: z.string().max(400),
  whyRecommended: z.string().max(300),
  imdbId: z.string().max(20).optional(),
});
export type ShowRecommendation = z.infer<typeof ShowRecommendationSchema>;

// ─── Streaming availability ───────────────────────────────────────────────────

export const StreamingResultSchema = z.object({
  platform: z.enum(["netflix", "hbo_max", "prime"]),
  available: z.boolean(),
  url: z.string().url().optional(),
  note: z.string().max(200).optional(),
});
export type StreamingResult = z.infer<typeof StreamingResultSchema>;

export const StreamingAvailabilitySchema = z.object({
  showTitle: z.string().max(120),
  results: z.array(StreamingResultSchema),
  checkedAt: z.string().datetime(),
});
export type StreamingAvailability = z.infer<typeof StreamingAvailabilitySchema>;

// ─── Final report ─────────────────────────────────────────────────────────────

export const FinalReportSchema = z.object({
  username: z.string().max(30),
  profile: InstagramProfileSchema,
  interests: InterestAnalysisSchema,
  recommendation: ShowRecommendationSchema,
  streaming: StreamingAvailabilitySchema,
  generatedAt: z.string().datetime(),
});
export type FinalReport = z.infer<typeof FinalReportSchema>;

// ─── Agent result wrapper ─────────────────────────────────────────────────────

export type AgentResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };
