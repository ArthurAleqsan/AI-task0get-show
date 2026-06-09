# get-show

A CLI AI agent that analyzes a public Instagram profile and recommends the perfect Friday-evening movie or series — then checks if it's on **Netflix** or **HBO Max**.

```
npm run get-show -- @instagram_username
```

---

## Architecture

```
CLI (src/cli.ts)
    │
    ▼
Coordinator (src/coordinator/index.ts)
    │
    ├─► Agent 1: Instagram Scanner     [claude-haiku-4-5]
    │       └── MCP Tool: instagram_get_public_profile
    │
    ├─► Agent 2: Interest Analyzer     [claude-3-5-haiku-20241022]
    │       └── Infers interests, mood, avoid-topics from profile
    │
    ├─► Agent 3: Recommender           [claude-sonnet-4-5]
    │       └── Picks the best Friday-evening show/movie
    │
    └─► Agent 4: Streaming Availability [claude-haiku-4-5]
            └── MCP Tool: streaming_check_availability

MCP Server (src/mcp/server.ts)  ← spawned as stdio child process
    ├── instagram_get_public_profile  (mock or Apify live)
    └── streaming_check_availability (mock or RapidAPI live)
```

Each agent uses a **different Claude model** — faster/cheaper models for data tasks, the most capable model for the creative recommendation step.

---

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env — add your ANTHROPIC_API_KEY at minimum
```

### 3. Build

```bash
npm run build
```

### 4. Run

```bash
npm run get-show -- @natgeo
npm run get-show -- @filmcritic
npm run get-show -- @devlife
```

> **No API key for Instagram?** The app ships with intelligent mock profiles so the full pipeline runs out of the box.

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | **Yes** | Anthropic API key from [console.anthropic.com](https://console.anthropic.com) |
| `APIFY_API_TOKEN` | No | Enables live public Instagram scraping (Apify actor). Falls back to mocks if absent. |
| `STREAMING_API_KEY` | No | RapidAPI key for Streaming Availability API. Falls back to mocks if absent. |
| `MAX_TOKENS_PER_AGENT` | No | Token cap per agent call (default: 2048) |
| `DEBUG` | No | Set to `true` to print raw agent I/O |

---

## Development mode (no build required)

```bash
npm run dev -- @username
```

Uses `tsx` to run TypeScript directly.

---

## Folder Structure

```
get-show/
├── src/
│   ├── cli.ts                         ← Entry point
│   ├── types/index.ts                 ← Zod schemas + TS types
│   ├── security/index.ts              ← Input sanitization, injection guards, PII redaction
│   ├── utils/llm.ts                   ← Shared Anthropic SDK wrapper
│   ├── coordinator/index.ts           ← Pipeline orchestrator
│   ├── agents/
│   │   ├── instagram-scanner.ts       ← Agent 1
│   │   ├── interest-analyzer.ts       ← Agent 2
│   │   ├── recommender.ts             ← Agent 3
│   │   └── streaming-availability.ts  ← Agent 4
│   └── mcp/
│       ├── server.ts                  ← Local MCP server (stdio)
│       ├── client.ts                  ← MCP client wrapper
│       └── mocks/
│           ├── instagram.ts           ← Mock Instagram profiles
│           └── streaming.ts           ← Mock streaming availability data
├── .env.example
├── package.json
├── tsconfig.json
└── README.md
```

---

## Security & Privacy

| Concern | Mitigation |
|---|---|
| **Prompt injection** | All profile text is run through a regex injection detector before being embedded in any LLM prompt. Detected attacks throw an error and halt the pipeline. |
| **PII leakage** | Emails, phone numbers, and card numbers are automatically redacted with `[EMAIL]`, `[PHONE]`, `[CARD]` before LLM calls and logging. |
| **Private profiles** | The scanner agent explicitly checks `isPublic` and aborts if `false`. |
| **Username validation** | The CLI argument is validated against Instagram's allowed character set before any network call. |
| **Agent output validation** | Every agent output is parsed with a strict Zod schema before being passed to the next agent — preventing one compromised agent from injecting data into another. |
| **No persistent storage** | Profile data is held only in memory for the duration of one run. Nothing is written to disk. |
| **Token cap** | All LLM calls are capped at `MAX_TOKENS_PER_AGENT` (default 2048) to limit cost and response surface. |
| **MCP child process isolation** | The MCP server runs as a separate process communicating over stdio, limiting its access to the parent process. |

---

## Sample Output

```
  🎬  get-show
  Friday evening recommendation for @devlife

────────────────────────────────────────────────────────────

  🍿  Halt and Catch Fire  (Series, 2014)
  Drama · Tech · History

  Set in the early days of the PC revolution, this series
  follows engineers and visionaries racing to build the future.

  Why for you: Mirrors your passion for programming culture,
  open source, and building in public.

  📺  Streaming availability

  ✓ Netflix (your subscription)
    https://www.netflix.com/search?q=Halt+and+Catch+Fire
  ✗ HBO Max (your subscription)
  ✗ Prime Video (not subscribed)

  🧠  Interests detected from profile

  [█████]  98%  Software Engineering
               rust crate, typescript strict mode, pragmatic programmer
  [████░]  82%  Open Source
               30-day contribution streak, github
  [███░░]  64%  Books / Learning
               reading, 3rd time through, different lesson
  ...
```

---

## Adding a Real Streaming API

1. Sign up at [RapidAPI Streaming Availability](https://rapidapi.com/movie-of-the-night-movie-of-the-night-default/api/streaming-availability)
2. Copy your key to `.env`: `STREAMING_API_KEY=your_key_here`
3. Rebuild: `npm run build`

The MCP server auto-detects the key and switches from mock to live data.

---

## Adding Live Instagram Data

1. Create a free [Apify account](https://apify.com)
2. Copy your API token to `.env`: `APIFY_API_TOKEN=apify_api_...`
3. Rebuild: `npm run build`

Only **public** profiles are accessible. The Apify Instagram Profile Scraper respects Instagram's Terms of Service for public data.
