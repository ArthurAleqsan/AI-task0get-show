#!/usr/bin/env node
/**
 * CLI entry point — `npm run get-show -- @instagram_username`
 */

import "dotenv/config";
import chalk from "chalk";
import ora from "ora";
import { runCoordinator, type PipelineStep } from "./coordinator/index.js";
import { sanitizeUsername } from "./security/index.js";
import type { FinalReport } from "./types/index.js";

// ─── Step labels for the spinner ─────────────────────────────────────────────

const STEP_LABELS: Record<PipelineStep, string> = {
  instagram_scan:    "Scanning public Instagram profile…",
  interest_analysis: "Analyzing interests with Claude…",
  recommendation:    "Generating Friday-evening recommendation…",
  streaming_check:   "Checking streaming availability…",
  done:              "Done!",
};

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const rawArg = process.argv[2];

  if (!rawArg) {
    console.error(chalk.red("\n  Usage: npm run get-show -- @instagram_username\n"));
    process.exit(1);
  }

  // Validate username early so we fail before hitting the API
  let username: string;
  try {
    username = sanitizeUsername(rawArg);
  } catch (err) {
    console.error(chalk.red(`\n  ${String(err)}\n`));
    process.exit(1);
  }

  printBanner(username);

  const spinner = ora({ text: STEP_LABELS["instagram_scan"], color: "cyan" }).start();

  const result = await runCoordinator({
    username,
    onProgress: (step, detail) => {
      if (step === "done") {
        spinner.succeed(chalk.green("Pipeline complete"));
      } else {
        const label = STEP_LABELS[step];
        spinner.text = detail ? `${label} (${chalk.dim(detail)})` : label;
      }
    },
  });

  if (!result.ok) {
    spinner.fail(chalk.red(`Failed at step: ${result.step}`));
    console.error(chalk.red(`\n  Error: ${result.error}\n`));
    process.exit(1);
  }

  printReport(result.report, result.models);
}

// ─── Output formatters ────────────────────────────────────────────────────────

function printBanner(username: string): void {
  console.log();
  console.log(chalk.bold.cyan("  🎬  get-show"));
  console.log(chalk.dim(`  Friday evening recommendation for @${username}`));
  console.log();
}

function printReport(report: FinalReport, models: Record<string, string>): void {
  const { recommendation: rec, streaming, interests } = report;

  console.log();
  console.log(chalk.bold("─".repeat(60)));
  console.log();

  // ── Recommendation ─────────────────────────────────────────────
  const typeLabel = rec.type === "series" ? "Series" : "Movie";
  console.log(
    `  ${chalk.bold.yellow("🍿  " + rec.title)}  ` +
    chalk.dim(`(${typeLabel}, ${rec.year})`)
  );
  console.log(`  ${chalk.dim(rec.genres.join(" · "))}`);
  console.log();
  console.log(`  ${rec.synopsis}`);
  console.log();
  console.log(`  ${chalk.cyan("Why for you:")} ${rec.whyRecommended}`);
  console.log();

  // ── Streaming availability ─────────────────────────────────────
  console.log(chalk.bold("  📺  Streaming availability"));
  console.log();

  for (const r of streaming.results) {
    const name = formatPlatformName(r.platform);
    const isSubscribed = r.platform === "netflix" || r.platform === "hbo_max";
    const badge = isSubscribed ? chalk.dim("(your subscription)") : chalk.dim("(not subscribed)");

    if (r.available) {
      const link = r.url ? chalk.underline.blue(r.url) : "";
      console.log(`  ${chalk.green("✓")} ${chalk.bold(name)} ${badge}`);
      if (link) console.log(`    ${link}`);
    } else {
      console.log(`  ${chalk.gray("✗")} ${chalk.gray(name)} ${badge}`);
    }
  }

  console.log();

  // ── Top interests detected ────────────────────────────────────
  console.log(chalk.bold("  🧠  Interests detected from profile"));
  console.log();
  const topInterests = interests.interests
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 5);

  for (const i of topInterests) {
    const bar = confidenceBar(i.confidence);
    console.log(`  ${bar} ${chalk.bold(i.category)}`);
    console.log(`       ${chalk.dim(i.evidence)}`);
  }

  console.log();

  // ── Data source note ──────────────────────────────────────────
  const sourceNote = report.profile.source === "mock"
    ? chalk.yellow("  ⚠  Using mock profile data (set APIFY_API_TOKEN for live Instagram data)")
    : chalk.green("  ✓  Live Instagram data via Apify");
  console.log(sourceNote);

  // ── Model info ────────────────────────────────────────────────
  console.log();
  console.log(chalk.dim("  Models used:"));
  for (const [agent, model] of Object.entries(models)) {
    console.log(chalk.dim(`    ${agent}: ${model}`));
  }

  console.log();
  console.log(chalk.dim(`  Generated: ${new Date(report.generatedAt).toLocaleString()}`));
  console.log();
  console.log(chalk.bold("─".repeat(60)));
  console.log();
}

function formatPlatformName(platform: string): string {
  const names: Record<string, string> = {
    netflix: "Netflix",
    hbo_max: "HBO Max",
    prime:   "Prime Video",
  };
  return names[platform] ?? platform;
}

function confidenceBar(confidence: number): string {
  const filled = Math.round(confidence * 5);
  const bar = "█".repeat(filled) + "░".repeat(5 - filled);
  const pct = Math.round(confidence * 100);
  return chalk.cyan(`[${bar}]`) + chalk.dim(` ${pct}%`);
}

// ─── Run ──────────────────────────────────────────────────────────────────────

main().catch((err) => {
  console.error(chalk.red("\n  Unexpected error:"), err);
  process.exit(1);
});
