/**
 * Mock streaming availability data.
 * Returns plausible results for well-known titles; generic available/unavailable
 * for anything else. Simulates realistic Netflix + HBO/Max coverage.
 */

import type { StreamingAvailability } from "../../types/index.js";

type Platform = "netflix" | "hbo_max" | "prime";

interface MockEntry {
  netflix: boolean;
  hbo_max: boolean;
  prime: boolean;
}

const KNOWN_SHOWS: Record<string, MockEntry> = {
  // Netflix originals
  "squid game":           { netflix: true,  hbo_max: false, prime: false },
  "stranger things":      { netflix: true,  hbo_max: false, prime: false },
  "the crown":            { netflix: true,  hbo_max: false, prime: false },
  "wednesday":            { netflix: true,  hbo_max: false, prime: false },
  "the witcher":          { netflix: true,  hbo_max: false, prime: false },
  "black mirror":         { netflix: true,  hbo_max: false, prime: false },
  "daredevil":            { netflix: true,  hbo_max: false, prime: false },
  "ozark":                { netflix: true,  hbo_max: false, prime: false },
  "dark":                 { netflix: true,  hbo_max: false, prime: false },

  // HBO / Max originals
  "the last of us":       { netflix: false, hbo_max: true,  prime: false },
  "succession":           { netflix: false, hbo_max: true,  prime: false },
  "house of the dragon":  { netflix: false, hbo_max: true,  prime: false },
  "euphoria":             { netflix: false, hbo_max: true,  prime: false },
  "the wire":             { netflix: false, hbo_max: true,  prime: false },
  "game of thrones":      { netflix: false, hbo_max: true,  prime: false },
  "white lotus":          { netflix: false, hbo_max: true,  prime: false },
  "band of brothers":     { netflix: false, hbo_max: true,  prime: false },
  "barry":                { netflix: false, hbo_max: true,  prime: false },

  // Prime originals
  "the boys":             { netflix: false, hbo_max: false, prime: true  },
  "reacher":              { netflix: false, hbo_max: false, prime: true  },
  "rings of power":       { netflix: false, hbo_max: false, prime: true  },
  "jack ryan":            { netflix: false, hbo_max: false, prime: true  },
  "invincible":           { netflix: false, hbo_max: false, prime: true  },

  // Widely available / licensed
  "inception":            { netflix: false, hbo_max: true,  prime: true  },
  "interstellar":         { netflix: false, hbo_max: false, prime: true  },
  "dune":                 { netflix: false, hbo_max: true,  prime: false },
  "dune part two":        { netflix: false, hbo_max: true,  prime: false },
  "oppenheimer":          { netflix: false, hbo_max: false, prime: true  },
  "parasite":             { netflix: true,  hbo_max: false, prime: false },
  "everything everywhere all at once": { netflix: false, hbo_max: false, prime: true },
  "the bear":             { netflix: false, hbo_max: false, prime: false },
  "severance":            { netflix: false, hbo_max: false, prime: true  },
  "andor":                { netflix: false, hbo_max: false, prime: false },
  "the mandalorian":      { netflix: false, hbo_max: false, prime: false },
};

const PLATFORM_URLS: Record<Platform, string> = {
  netflix: "https://www.netflix.com/search?q=",
  hbo_max: "https://www.max.com/search?q=",
  prime:   "https://www.primevideo.com/search?phrase=",
};

export function mockStreamingAvailability(title: string): StreamingAvailability {
  const key = title.toLowerCase().trim();
  const platforms: Platform[] = ["netflix", "hbo_max", "prime"];

  // Check known shows first
  const known = KNOWN_SHOWS[key];

  const results = platforms.map((platform) => {
    const available = known ? known[platform] : pseudoRandom(title, platform);
    return {
      platform,
      available,
      url: available ? `${PLATFORM_URLS[platform]}${encodeURIComponent(title)}` : undefined,
      note: !known ? "(mock — no live API key configured)" : undefined,
    };
  });

  return {
    showTitle: title,
    results,
    checkedAt: new Date().toISOString(),
  };
}

/** Stable pseudo-random availability for unknown titles (seeded by title+platform). */
function pseudoRandom(title: string, platform: Platform): boolean {
  let hash = 0;
  const str = title + platform;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % 3 === 0; // ~33% chance available
}
