/**
 * Local MCP stub server — exposes two tools:
 *   1. instagram_get_public_profile  – returns mock/live public Instagram data
 *   2. streaming_check_availability  – returns mock streaming availability
 *
 * Run as a child process via stdio transport; the coordinator spawns it
 * automatically so you don't need to start it manually.
 *
 * To enable live data, set APIFY_API_TOKEN and STREAMING_API_KEY in .env.
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { sanitizeUsername } from "../security/index.js";
import { mockInstagramProfile } from "./mocks/instagram.js";
import { mockStreamingAvailability } from "./mocks/streaming.js";

const server = new Server(
  { name: "get-show-mcp", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

// ─── Tool definitions ─────────────────────────────────────────────────────────

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "instagram_get_public_profile",
      description:
        "Fetch public Instagram profile data (bio, recent post captions, hashtags). " +
        "Only accesses publicly available information. Never fetches private accounts.",
      inputSchema: {
        type: "object",
        properties: {
          username: {
            type: "string",
            description: "Instagram username without the @ symbol",
            pattern: "^[a-zA-Z0-9._]{1,30}$",
          },
        },
        required: ["username"],
        additionalProperties: false,
      },
    },
    {
      name: "streaming_check_availability",
      description:
        "Check whether a movie or series is currently available on Netflix, HBO/Max, or Prime Video.",
      inputSchema: {
        type: "object",
        properties: {
          title: {
            type: "string",
            description: "Movie or series title",
            maxLength: 120,
          },
          year: {
            type: "number",
            description: "Release year (used to disambiguate titles)",
          },
          imdbId: {
            type: "string",
            description: "IMDB ID (optional, improves accuracy)",
            pattern: "^tt[0-9]{7,8}$",
          },
        },
        required: ["title"],
        additionalProperties: false,
      },
    },
  ],
}));

// ─── Tool handlers ────────────────────────────────────────────────────────────

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (name === "instagram_get_public_profile") {
    const rawUsername = (args as Record<string, unknown>)["username"];
    if (typeof rawUsername !== "string") {
      return { content: [{ type: "text", text: JSON.stringify({ error: "username must be a string" }) }], isError: true };
    }

    let username: string;
    try {
      username = sanitizeUsername(rawUsername);
    } catch (err) {
      return {
        content: [{ type: "text", text: JSON.stringify({ error: String(err) }) }],
        isError: true,
      };
    }

    // Prefer live Apify data if token is available
    if (process.env["APIFY_API_TOKEN"]) {
      try {
        const profile = await fetchApifyProfile(username);
        return { content: [{ type: "text", text: JSON.stringify(profile) }] };
      } catch {
        // Fall through to mock on network errors
      }
    }

    const profile = mockInstagramProfile(username);
    return { content: [{ type: "text", text: JSON.stringify(profile) }] };
  }

  if (name === "streaming_check_availability") {
    const a = args as Record<string, unknown>;
    const title = String(a["title"] ?? "").slice(0, 120);
    const year = typeof a["year"] === "number" ? a["year"] : undefined;
    const imdbId = typeof a["imdbId"] === "string" ? a["imdbId"] : undefined;

    if (process.env["STREAMING_API_KEY"]) {
      try {
        const result = await fetchRealStreamingAvailability(title, year, imdbId);
        return { content: [{ type: "text", text: JSON.stringify(result) }] };
      } catch {
        // Fall through to mock
      }
    }

    const result = mockStreamingAvailability(title);
    return { content: [{ type: "text", text: JSON.stringify(result) }] };
  }

  return {
    content: [{ type: "text", text: JSON.stringify({ error: `Unknown tool: ${name}` }) }],
    isError: true,
  };
});

// ─── Live data helpers (only called when API keys are present) ────────────────

async function fetchApifyProfile(username: string) {
  const token = process.env["APIFY_API_TOKEN"]!;
  const url =
    `https://api.apify.com/v2/acts/apify~instagram-profile-scraper/run-sync-get-dataset-items` +
    `?token=${token}&timeout=30`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usernames: [username] }),
  });
  if (!res.ok) throw new Error(`Apify error: ${res.status}`);
  const data = (await res.json()) as unknown[];
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error("No Apify data returned");
  }

  const raw = data[0] as Record<string, unknown>;
  const isPrivate = Boolean(raw["private"] ?? raw["isPrivate"] ?? false);

  if (isPrivate) {
    throw new Error("Profile is private — cannot access data");
  }

  const posts = (Array.isArray(raw["latestPosts"]) ? raw["latestPosts"] : []) as Record<string, unknown>[];

  return {
    username,
    bio: String(raw["biography"] ?? "").slice(0, 500),
    postCaptions: posts.map((p) => String(p["caption"] ?? "").slice(0, 2200)).slice(0, 20),
    hashtags: extractHashtags(posts),
    highlightTitles: [],
    isPublic: true,
    source: "live" as const,
  };
}

async function fetchRealStreamingAvailability(
  title: string,
  year: number | undefined,
  imdbId: string | undefined
) {
  const apiKey = process.env["STREAMING_API_KEY"]!;
  const params = new URLSearchParams({
    title,
    country: "us",
    show_type: "all",
    output_language: "en",
  });
  if (imdbId) params.set("imdb_id", imdbId);

  const res = await fetch(
    `https://streaming-availability.p.rapidapi.com/shows/search/title?${params}`,
    {
      headers: {
        "X-RapidAPI-Key": apiKey,
        "X-RapidAPI-Host": "streaming-availability.p.rapidapi.com",
      },
    }
  );
  if (!res.ok) throw new Error(`Streaming API error: ${res.status}`);
  const data = (await res.json()) as unknown;
  return parseStreamingApiResponse(title, data, year);
}

function parseStreamingApiResponse(title: string, data: unknown, year?: number) {
  const shows = Array.isArray(data) ? data : [];
  const best = shows.find((s: unknown) => {
    const show = s as Record<string, unknown>;
    if (!year) return true;
    return Number(show["releaseYear"] ?? show["firstAirYear"] ?? 0) === year;
  }) as Record<string, unknown> | undefined;

  const streamingInfo = (best?.["streamingInfo"] as Record<string, unknown> | undefined) ?? {};
  const us = (streamingInfo["us"] ?? []) as Array<Record<string, unknown>>;

  const platformMap: Record<string, "netflix" | "hbo_max" | "prime"> = {
    netflix: "netflix",
    hbo: "hbo_max",
    max: "hbo_max",
    hbomax: "hbo_max",
    prime: "prime",
    primevideo: "prime",
    amazon: "prime",
  };

  const results = (["netflix", "hbo_max", "prime"] as const).map((platform) => {
    const hit = us.find((entry) => {
      const svc = String(entry["service"] ?? "").toLowerCase();
      return platformMap[svc] === platform;
    });
    return {
      platform,
      available: !!hit,
      url: hit ? String(hit["link"] ?? "") : undefined,
    };
  });

  return {
    showTitle: title,
    results,
    checkedAt: new Date().toISOString(),
  };
}

function extractHashtags(posts: Record<string, unknown>[]): string[] {
  const tags = new Set<string>();
  for (const post of posts) {
    const caption = String(post["caption"] ?? "");
    const matches = caption.match(/#[\w]{1,100}/g) ?? [];
    matches.forEach((t) => tags.add(t.toLowerCase()));
  }
  return Array.from(tags).slice(0, 100);
}

// ─── Start server ─────────────────────────────────────────────────────────────

const transport = new StdioServerTransport();
await server.connect(transport);
