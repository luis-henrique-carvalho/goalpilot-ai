import fs from "node:fs";
import path from "node:path";
import {
  formatRoadmapEvalScorecard,
  runRoadmapEval,
} from "./roadmap-eval-runner";

interface CliArgs {
  live: boolean;
  judge: boolean;
  json: boolean;
  help: boolean;
  scenarioIds: string[];
}

function parseCliArgs(argv: readonly string[]): CliArgs {
  const scenarioIds: string[] = [];
  let live = false;
  let judge = false;
  let json = false;
  let help = false;

  for (const arg of argv) {
    if (arg === "--live") {
      live = true;
    } else if (arg === "--judge") {
      judge = true;
    } else if (arg === "--json") {
      json = true;
    } else if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg.startsWith("--case=")) {
      const id = arg.slice("--case=".length).trim();
      if (id) scenarioIds.push(id);
    }
  }

  return { live, judge, json, help, scenarioIds };
}

function loadLocalEnvFilesIfNeeded(needsProviderEnv: boolean): void {
  if (!needsProviderEnv || typeof process.loadEnvFile !== "function") {
    return;
  }

  for (const filename of [".env", ".env.local"]) {
    const filePath = path.join(process.cwd(), filename);
    if (fs.existsSync(filePath)) {
      try {
        process.loadEnvFile(filePath);
      } catch {
        // Ignore unreadable local env files and let stage resolver report missing keys.
      }
    }
  }
}

function printUsage(): void {
  console.log(
    [
      "Usage: pnpm eval:roadmap [options]",
      "",
      "Options:",
      "  --live          Execute the real 3-stage AI pipeline using configured provider keys",
      "  --judge         Run LLM-as-Judge rubric (0-5 x 4 dimensions = /20, >= 16/20 bar)",
      "  --case=<id>     Evaluate only the specified scenario ID (repeatable)",
      "  --json          Output the structured eval report as JSON",
      "  -h, --help      Show this help message",
    ].join("\n"),
  );
}

async function main(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2));
  if (args.help) {
    printUsage();
    return;
  }

  loadLocalEnvFilesIfNeeded(args.live || args.judge);

  const report = await runRoadmapEval({
    live: args.live,
    judge: args.judge,
    scenarioIds: args.scenarioIds.length > 0 ? args.scenarioIds : undefined,
  });

  if (args.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(formatRoadmapEvalScorecard(report));
  }

  process.exitCode = report.meetsQualityBar ? 0 : 1;
}

main().catch((error) => {
  console.error(
    error instanceof Error ? error.message : "Roadmap eval failed unexpectedly",
  );
  process.exitCode = 1;
});
