/**
 * Mock Instagram profiles used when APIFY_API_TOKEN is not set.
 * These are entirely fictional profiles crafted to exercise the full pipeline.
 * No real person's data is used or stored.
 */

import type { InstagramProfile } from "../../types/index.js";

const MOCK_PROFILES: Record<string, InstagramProfile> = {
  __travel__: {
    username: "travel_lover",
    bio: "✈️ Exploring the world one city at a time | Food & culture addict | 📍 Currently: Lisbon",
    postCaptions: [
      "Lost in the streets of Lisbon 🇵🇹 Every corner tells a story. #travel #lisbon #europe",
      "The best espresso I've ever had was in a tiny café in Porto. Life is good ☕ #coffee #portugal",
      "Hiking through the Douro Valley — the vineyards are surreal. #hiking #wine #nature",
      "Street art in Berlin is an open-air museum. Blown away every single time. #berlin #streetart",
      "Sunset at Santorini. Overrated? Maybe. But still breathtaking. #greece #santorini #travel",
    ],
    hashtags: [
      "#travel", "#wanderlust", "#nature", "#food", "#coffee",
      "#hiking", "#photography", "#europe", "#adventure", "#streetphotography",
    ],
    highlightTitles: ["Portugal 🇵🇹", "Germany 🇩🇪", "Greece 🇬🇷", "Foodie", "Hikes"],
    followingCategories: ["Travel", "Photography", "Food & Drink", "Nature"],
    isPublic: true,
    source: "mock",
  },

  __tech__: {
    username: "dev_life",
    bio: "👨‍💻 Software engineer | Open source | Rust & TypeScript | Building in public",
    postCaptions: [
      "Just shipped my first Rust crate! Zero-cost abstractions are genuinely magical. #rust #programming",
      "Hot take: TypeScript strict mode should be the default for every project. Fight me. #typescript",
      "Reading 'The Pragmatic Programmer' for the third time. Different lesson every read. #books #dev",
      "New mechanical keyboard arrived. Productivity up 10%. Back pain up 50%. #devlife #keyboard",
      "Open source contribution streak: 30 days. The community energy is unmatched. #opensource #github",
    ],
    hashtags: [
      "#programming", "#rust", "#typescript", "#opensource", "#devlife",
      "#tech", "#coding", "#webdev", "#javascript", "#linux",
    ],
    highlightTitles: ["Projects", "Books", "Setup", "Talks"],
    followingCategories: ["Technology", "Science", "Books", "Education"],
    isPublic: true,
    source: "mock",
  },

  __fitness__: {
    username: "fit_daily",
    bio: "🏋️ CrossFit coach | Plant-based athlete | Marathon runner | Mindset > everything",
    postCaptions: [
      "5am club. The world is yours before anyone else is awake. #fitness #morningroutine",
      "Completed my first ultramarathon! 50k through the mountains. Body hurts, soul soars. #running #ultra",
      "Plant-based gains are real. Don't let anyone tell you otherwise 🌱 #vegan #fitness",
      "Rest days are part of training. Listen to your body. #recovery #mindset",
      "New PR on the deadlift! Hard work compounds. #crossfit #strengthtraining",
    ],
    hashtags: [
      "#fitness", "#crossfit", "#running", "#vegan", "#health",
      "#mindset", "#marathon", "#strength", "#plantbased", "#motivation",
    ],
    highlightTitles: ["Workouts", "Recipes", "Race Day", "My Journey"],
    followingCategories: ["Fitness", "Health", "Food & Drink", "Motivation"],
    isPublic: true,
    source: "mock",
  },

  __cinema__: {
    username: "cinephile_mx",
    bio: "🎬 Film nerd | Letterboxd: @cinephile_mx | Favorite director: Villeneuve | Always in the back row",
    postCaptions: [
      "Dune Part Two. Cinema is alive. Thank you Denis Villeneuve. #dune #film #cinema",
      "Rewatching all of Ingmar Bergman's filmography. The Seventh Seal still haunts me. #bergman #arthouse",
      "Criterion Collection haul 📦 Very broke, very happy. #criterion #film #cinephile",
      "The Bear season 2 is a masterpiece of anxiety television. #thebear #tvshows #streaming",
      "Hot take: Mandy (2018) is one of the most underrated films of the decade. #mandy #horrorfilm",
    ],
    hashtags: [
      "#film", "#cinema", "#arthouse", "#horrormovies", "#tvshows",
      "#criterion", "#filmmaking", "#cinephile", "#streaming", "#scifi",
    ],
    highlightTitles: ["Top 10 Films", "Directors", "Reviews", "Watchlist"],
    followingCategories: ["Movies", "TV Shows", "Art", "Music"],
    isPublic: true,
    source: "mock",
  },
};

/** Deterministically pick a mock profile. Real username → closest mock bucket. */
export function mockInstagramProfile(username: string): InstagramProfile {
  const lower = username.toLowerCase();

  if (lower.includes("travel") || lower.includes("trip") || lower.includes("wander")) {
    return { ...MOCK_PROFILES["__travel__"]!, username };
  }
  if (lower.includes("dev") || lower.includes("code") || lower.includes("tech") || lower.includes("prog")) {
    return { ...MOCK_PROFILES["__tech__"]!, username };
  }
  if (lower.includes("fit") || lower.includes("gym") || lower.includes("run") || lower.includes("sport")) {
    return { ...MOCK_PROFILES["__fitness__"]!, username };
  }
  if (lower.includes("film") || lower.includes("cine") || lower.includes("movie")) {
    return { ...MOCK_PROFILES["__cinema__"]!, username };
  }

  // Default: deterministic bucket based on username hash
  const bucket = username.charCodeAt(0) % 4;
  const keys = ["__travel__", "__tech__", "__fitness__", "__cinema__"] as const;
  return { ...MOCK_PROFILES[keys[bucket]!]!, username };
}
