#!/usr/bin/env node
/**
 * validate-factory.mjs — Zero-dependency Open Factory Spec (v0.2.0) validator.
 *
 * Validates YAML syntax, Markdown frontmatter, resource fields, and cross-file
 * invariants from Open Factory Spec §5 for the `factory/` directory.
 *
 * Usage:
 *   node ./.agents/scripts/validate-factory.mjs [factoryDir]
 */

import fs from "node:fs";
import path from "node:path";

const FACTORY_DIR = path.resolve(process.argv[2] ?? "factory");
const SHA_REF_RE = /^[^\s/:@]+:[^\s/:@]+(\/[^\s/:@]+)+@[0-9a-fA-F]{40}$/;
const HEX40_RE = /^[0-9a-fA-F]{40}$/;
const VALID_ROLES = new Set([
  "foreman",
  "triage",
  "spec",
  "implement",
  "review",
  "verify",
  "custom",
]);

function stripInlineComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === "\\" && quote === '"') {
        i++;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === "#" && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i).trimEnd();
    }
  }
  return line;
}

function parseScalar(raw) {
  const s = raw.trim();
  if (s === "" || s === "null" || s === "~") return null;
  if (s === "true") return true;
  if (s === "false") return false;
  if (s === "[]") return [];
  if (s === "{}") return {};
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(s)) return Number(s);
  if (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith("'") && s.endsWith("'"))
  ) {
    const inner = s.slice(1, -1);
    return s.startsWith('"') ? inner.replace(/\\"/g, '"') : inner.replace(/''/g, "'");
  }
  if (s.startsWith("[") && s.endsWith("]")) {
    return s
      .slice(1, -1)
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .map(parseScalar);
  }
  return s;
}

function splitKeyValue(text) {
  let quote = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === "\\" && quote === '"') i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === ":" && (i + 1 === text.length || /\s/.test(text[i + 1]))) {
      return [text.slice(0, i).trim(), text.slice(i + 1).trim()];
    }
  }
  return null;
}

/**
 * Minimal strict YAML parser supporting OFS mappings, sequences, scalars, and
 * block scalars (`|` / `>` / `>-` / `|-`). Rejects duplicate mapping keys.
 */
function parseYaml(source, fileLabel) {
  const rawLines = source.replace(/\r\n?/g, "\n").split("\n");
  const lines = [];

  for (let idx = 0; idx < rawLines.length; idx++) {
    const raw = rawLines[idx];
    const clean = stripInlineComment(raw);
    if (!clean.trim()) continue;
    const indent = clean.length - clean.trimStart().length;
    lines.push({ indent, text: clean.trimStart(), raw, lineNo: idx + 1 });
  }

  let pos = 0;

  function readBlockScalar(parentIndent, indicator) {
    const folded = indicator.startsWith(">");
    const strip = indicator.endsWith("-");
    const chunks = [];
    let baseIndent = null;

    // Re-scan rawLines starting after the current line for accurate blank-line handling
    const startLine = lines[pos - 1].lineNo;
    let rawIdx = startLine;
    while (rawIdx < rawLines.length) {
      const r = rawLines[rawIdx];
      if (!r.trim()) {
        if (baseIndent !== null) chunks.push("");
        rawIdx++;
        continue;
      }
      const ind = r.length - r.trimStart().length;
      if (ind <= parentIndent) break;
      if (baseIndent === null) baseIndent = ind;
      chunks.push(r.slice(baseIndent));
      rawIdx++;
    }

    while (pos < lines.length && lines[pos].lineNo <= rawIdx) {
      pos++;
    }

    let text = folded
      ? chunks
          .map((c) => (c === "" ? "\n" : c))
          .join(" ")
          .replace(/ \n /g, "\n")
      : chunks.join("\n");
    if (!strip && chunks.length > 0) text += "\n";
    return text.trimEnd();
  }

  function parseNode(expectedIndent) {
    if (pos >= lines.length) return {};
    if (lines[pos].text.startsWith("- ") || lines[pos].text === "-") {
      return parseSequence(expectedIndent);
    }
    return parseMapping(expectedIndent);
  }

  function parseSequence(seqIndent) {
    const arr = [];
    while (pos < lines.length) {
      const cur = lines[pos];
      if (cur.indent < seqIndent) break;
      if (cur.indent !== seqIndent || !(cur.text === "-" || cur.text.startsWith("- "))) {
        break;
      }
      pos++;
      const rest = cur.text === "-" ? "" : cur.text.slice(2).trimStart();
      if (!rest) {
        if (pos < lines.length && lines[pos].indent > seqIndent) {
          arr.push(parseNode(lines[pos].indent));
        } else {
          arr.push(null);
        }
        continue;
      }
      const kv = splitKeyValue(rest);
      if (kv) {
        const obj = {};
        const itemIndent = cur.indent + 2;
        const [k, v] = kv;
        if (v === "|" || v === "|-" || v === ">" || v === ">-") {
          obj[k] = readBlockScalar(cur.indent, v);
        } else if (v === "") {
          obj[k] =
            pos < lines.length && lines[pos].indent > cur.indent
              ? parseNode(lines[pos].indent)
              : null;
        } else {
          obj[k] = parseScalar(v);
        }
        while (pos < lines.length && lines[pos].indent >= itemIndent) {
          const next = lines[pos];
          if (next.indent > itemIndent) {
            throw new Error(`${fileLabel}:${next.lineNo}: unexpected indentation`);
          }
          if (next.text.startsWith("- ")) break;
          const nextKv = splitKeyValue(next.text);
          if (!nextKv) {
            throw new Error(`${fileLabel}:${next.lineNo}: invalid mapping entry`);
          }
          const [nk, nv] = nextKv;
          if (Object.hasOwn(obj, nk)) {
            throw new Error(`${fileLabel}:${next.lineNo}: duplicate key '${nk}'`);
          }
          pos++;
          if (nv === "|" || nv === "|-" || nv === ">" || nv === ">-") {
            obj[nk] = readBlockScalar(next.indent, nv);
          } else if (nv === "") {
            obj[nk] =
              pos < lines.length && lines[pos].indent > next.indent
                ? parseNode(lines[pos].indent)
                : null;
          } else {
            obj[nk] = parseScalar(nv);
          }
        }
        arr.push(obj);
      } else if (rest === "|" || rest === "|-" || rest === ">" || rest === ">-") {
        arr.push(readBlockScalar(cur.indent, rest));
      } else {
        arr.push(parseScalar(rest));
      }
    }
    return arr;
  }

  function parseMapping(mapIndent) {
    const obj = {};
    while (pos < lines.length) {
      const cur = lines[pos];
      if (cur.indent < mapIndent) break;
      if (cur.indent > mapIndent) {
        throw new Error(`${fileLabel}:${cur.lineNo}: unexpected indentation`);
      }
      if (cur.text === "-" || cur.text.startsWith("- ")) break;
      const kv = splitKeyValue(cur.text);
      if (!kv) {
        throw new Error(`${fileLabel}:${cur.lineNo}: expected key: value, got '${cur.text}'`);
      }
      const [key, val] = kv;
      if (Object.hasOwn(obj, key)) {
        throw new Error(`${fileLabel}:${cur.lineNo}: duplicate key '${key}'`);
      }
      pos++;
      if (val === "|" || val === "|-" || val === ">" || val === ">-") {
        obj[key] = readBlockScalar(cur.indent, val);
      } else if (val === "") {
        if (pos < lines.length && lines[pos].indent > mapIndent) {
          obj[key] = parseNode(lines[pos].indent);
        } else {
          obj[key] = null;
        }
      } else {
        obj[key] = parseScalar(val);
      }
    }
    return obj;
  }

  if (lines.length === 0) return {};
  return parseNode(lines[0].indent);
}

function parseFrontmatterMarkdown(filePath) {
  const raw = fs.readFileSync(filePath, "utf8").replace(/\r\n?/g, "\n");
  const lines = raw.split("\n");
  if (lines[0] !== "---") {
    throw new Error(`${filePath}: must start with '---' frontmatter fence`);
  }
  const closeIdx = lines.indexOf("---", 1);
  if (closeIdx === -1) {
    throw new Error(`${filePath}: missing closing '---' frontmatter fence`);
  }
  const yamlText = lines.slice(1, closeIdx).join("\n");
  const body = lines.slice(closeIdx + 1).join("\n");
  const frontmatter = yamlText.trim() ? parseYaml(yamlText, filePath) : {};
  return { frontmatter, body };
}

function listSubdirs(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  return fs
    .readdirSync(dirPath, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
}

function listYamlFiles(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  return fs
    .readdirSync(dirPath, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith(".yaml"))
    .map((d) => d.name.slice(0, -5))
    .sort();
}

function validate() {
  const errors = [];
  const check = (cond, msg) => {
    if (!cond) errors.push(msg);
  };

  const factoryYamlPath = path.join(FACTORY_DIR, "factory.yaml");
  if (!fs.existsSync(factoryYamlPath)) {
    console.error(`FAIL: missing ${factoryYamlPath}`);
    process.exit(1);
  }

  const factory = parseYaml(fs.readFileSync(factoryYamlPath, "utf8"), factoryYamlPath);
  check(factory.schemaVersion === "0.2.0", "factory.yaml: schemaVersion must be '0.2.0'");
  check(typeof factory.name === "string" && factory.name.trim().length > 0, "factory.yaml: name is required");
  check(Array.isArray(factory.repositories) && factory.repositories.length > 0, "factory.yaml: repositories must be non-empty");
  check(factory.workerDefaults && typeof factory.workerDefaults === "object", "factory.yaml: workerDefaults is required");

  if (factory.workerDefaults) {
    const hasModel = factory.workerDefaults.model !== undefined;
    const hasHarness = factory.workerDefaults.harness !== undefined;
    check(hasModel !== hasHarness, "factory.yaml: workerDefaults must declare exactly one of model or harness");
    if (hasHarness) {
      check(Boolean(factory.workerDefaults.harness?.type), "factory.yaml: workerDefaults.harness.type is required");
      check(factory.workerDefaults.harness?.model !== undefined, "factory.yaml: workerDefaults.harness.model is required");
    }
  }

  const repoKeys = new Set(
    (factory.repositories ?? []).map((r) => `${r.owner}/${r.name}`),
  );
  for (const hook of factory.hooks ?? []) {
    check(Boolean(hook.format), "factory.yaml: hook.format is required");
    check(Boolean(hook.path) && !hook.path.includes(".."), `factory.yaml: invalid hook.path '${hook.path}'`);
    if (hook.repository) {
      check(
        repoKeys.has(`${hook.repository.owner}/${hook.repository.name}`),
        `factory.yaml: hook repository '${hook.repository.owner}/${hook.repository.name}' not declared in repositories`,
      );
    }
  }

  // Runners
  const runnerNames = listYamlFiles(path.join(FACTORY_DIR, "runners"));
  const runners = new Set(runnerNames);
  for (const name of runnerNames) {
    const p = path.join(FACTORY_DIR, "runners", `${name}.yaml`);
    const runner = parseYaml(fs.readFileSync(p, "utf8"), p);
    const os = runner.platform?.os ?? "linux";
    if (os === "linux") {
      check(Boolean(runner.platform?.linux?.dockerImage), `runners/${name}.yaml: linux runner requires platform.linux.dockerImage`);
      check(!runner.platform?.mac, `runners/${name}.yaml: linux runner must not declare platform.mac`);
    }
  }

  if (factory.workerDefaults?.runner) {
    check(runners.has(factory.workerDefaults.runner), `factory.yaml: unknown workerDefaults.runner '${factory.workerDefaults.runner}'`);
  }
  if (factory.scorerDefaults?.runner) {
    check(runners.has(factory.scorerDefaults.runner), `factory.yaml: unknown scorerDefaults.runner '${factory.scorerDefaults.runner}'`);
  }

  // Workers
  const workerNames = listSubdirs(path.join(FACTORY_DIR, "workers"));
  const workers = new Map();
  let foremen = 0;

  for (const name of workerNames) {
    const p = path.join(FACTORY_DIR, "workers", name, "worker.md");
    check(fs.existsSync(p), `workers/${name}/worker.md is missing`);
    if (!fs.existsSync(p)) continue;
    const { frontmatter, body } = parseFrontmatterMarkdown(p);
    workers.set(name, { frontmatter, body });
    const role = frontmatter.workerRole ?? "custom";
    check(VALID_ROLES.has(role), `workers/${name}/worker.md: invalid workerRole '${role}'`);
    if (role === "foreman") foremen++;
    check(!(frontmatter.model !== undefined && frontmatter.harness !== undefined), `workers/${name}/worker.md: model and harness are mutually exclusive`);
    if (factory.blueprint) {
      check(frontmatter.spawnableBy === undefined, `workers/${name}/worker.md: spawnableBy is forbidden when blueprint is declared`);
    }
    if (frontmatter.runner) {
      check(runners.has(frontmatter.runner), `workers/${name}/worker.md: unknown runner '${frontmatter.runner}'`);
    }
    if (!frontmatter.extends) {
      check(body.trim().length > 0, `workers/${name}/worker.md: prompt body must be non-empty`);
    }
  }
  check(workerNames.length >= 1, "At least one worker is required");
  check(foremen === 1, `Expected exactly 1 foreman worker, found ${foremen}`);

  // Blueprint
  const stageNames = new Set();
  if (factory.blueprint) {
    const bp = factory.blueprint;
    const rootWorker = workers.get(bp.worker);
    check(Boolean(rootWorker), `blueprint.worker '${bp.worker}' does not exist in workers/`);
    check(rootWorker?.frontmatter.workerRole === "foreman", `blueprint.worker '${bp.worker}' must have workerRole: foreman`);
    const stages = bp.stages ?? {};
    const stageKeys = Object.keys(stages);
    check(stageKeys.length > 0, "blueprint.stages must define at least one stage");

    for (const stageName of stageKeys) {
      check(
        stageName.length > 0 && !stageName.includes("/") && !["start", "end", "foreman"].includes(stageName),
        `Invalid blueprint stage name '${stageName}'`,
      );
      stageNames.add(stageName);
    }

    const extractEdges = (toVal) => {
      if (typeof toVal === "string") return [toVal];
      if (Array.isArray(toVal)) return toVal.map((e) => e.stage);
      return [];
    };

    const startTargets = extractEdges(bp.start?.to);
    check(startTargets.length > 0, "blueprint.start.to is required");
    for (const t of startTargets) {
      check(t !== "end" && stageNames.has(t), `blueprint.start.to target '${t}' must be a valid stage (not 'end')`);
    }

    for (const [stageName, stage] of Object.entries(stages)) {
      check(workers.has(stage.worker), `blueprint stage '${stageName}' references unknown worker '${stage.worker}'`);
      if (typeof stage.prompt === "object" && stage.prompt !== null) {
        const promptPath = path.join(FACTORY_DIR, stage.prompt.file ?? "");
        check(
          Boolean(stage.prompt.file) && !stage.prompt.file.includes("..") && fs.existsSync(promptPath),
          `blueprint stage '${stageName}' prompt.file '${stage.prompt.file}' does not exist`,
        );
      } else {
        check(typeof stage.prompt === "string" && stage.prompt.trim().length > 0, `blueprint stage '${stageName}' requires a prompt`);
      }

      const targets = extractEdges(stage.to);
      check(targets.length > 0, `blueprint stage '${stageName}' requires outgoing 'to' edge(s)`);
      for (const t of targets) {
        check(t === "end" || stageNames.has(t), `blueprint stage '${stageName}' targets unknown stage '${t}'`);
      }
    }

    // Reachability check: 'end' must be reachable from 'start'
    const visited = new Set();
    const queue = [...startTargets];
    let reachedEnd = false;
    while (queue.length > 0) {
      const curr = queue.shift();
      if (curr === "end") {
        reachedEnd = true;
        continue;
      }
      if (visited.has(curr) || !stages[curr]) continue;
      visited.add(curr);
      for (const next of extractEdges(stages[curr].to)) {
        queue.push(next);
      }
    }
    check(reachedEnd, "blueprint: 'end' is not reachable from 'start'");
  }

  // Scorers
  const scorerDisplayNames = new Set();
  for (const slug of listSubdirs(path.join(FACTORY_DIR, "scorers"))) {
    const p = path.join(FACTORY_DIR, "scorers", slug, "scorer.md");
    check(fs.existsSync(p), `scorers/${slug}/scorer.md is missing`);
    if (!fs.existsSync(p)) continue;
    const { frontmatter, body } = parseFrontmatterMarkdown(p);
    check(body.trim().length > 0, `scorers/${slug}/scorer.md: body rubric must be non-empty`);
    check(Boolean(frontmatter.name), `scorers/${slug}/scorer.md: name is required`);
    if (frontmatter.name) {
      check(!scorerDisplayNames.has(frontmatter.name), `Duplicate scorer name '${frontmatter.name}'`);
      scorerDisplayNames.add(frontmatter.name);
    }

    const targets = [
      frontmatter.workers !== undefined,
      frontmatter.stages !== undefined,
      frontmatter.scopeMode !== undefined,
    ].filter(Boolean).length;
    check(targets === 1, `scorers/${slug}/scorer.md: declare exactly one of workers, stages, or scopeMode`);

    for (const w of frontmatter.workers ?? []) {
      check(workers.has(w), `scorers/${slug}/scorer.md: unknown worker '${w}'`);
    }
    for (const s of frontmatter.stages ?? []) {
      check(stageNames.has(s), `scorers/${slug}/scorer.md: unknown stage '${s}'`);
    }

    const labels = frontmatter.labels ?? [];
    check(Array.isArray(labels) && labels.length >= 2, `scorers/${slug}/scorer.md: at least 2 labels required`);
    const labelVals = new Set(labels.map((l) => l.value));
    check(labelVals.size === labels.length, `scorers/${slug}/scorer.md: label values must be unique`);
    const pass = frontmatter.passingScore;
    check(typeof pass === "number" && pass >= 0 && pass <= 1, `scorers/${slug}/scorer.md: passingScore must be in [0, 1]`);
    check(labels.some((l) => l.score >= pass), `scorers/${slug}/scorer.md: at least one label must score >= passingScore`);
    check(labels.some((l) => l.score < pass), `scorers/${slug}/scorer.md: at least one label must score < passingScore`);
  }

  // Benchmarks
  const suiteDisplayNames = new Set();
  for (const suiteSlug of listSubdirs(path.join(FACTORY_DIR, "benchmarks"))) {
    const suiteDir = path.join(FACTORY_DIR, "benchmarks", suiteSlug);
    const suitePath = path.join(suiteDir, "suite.yaml");
    check(fs.existsSync(suitePath), `benchmarks/${suiteSlug}/suite.yaml is missing`);
    if (!fs.existsSync(suitePath)) continue;
    const suite = parseYaml(fs.readFileSync(suitePath, "utf8"), suitePath);
    check(Boolean(suite.name), `benchmarks/${suiteSlug}/suite.yaml: name is required`);
    if (suite.name) {
      check(!suiteDisplayNames.has(suite.name), `Duplicate benchmark suite name '${suite.name}'`);
      suiteDisplayNames.add(suite.name);
    }

    const targets = [
      suite.worker !== undefined,
      suite.stage !== undefined,
      suite.scopeMode !== undefined,
    ].filter(Boolean).length;
    check(targets === 1, `benchmarks/${suiteSlug}/suite.yaml: declare exactly one of worker, stage, or scopeMode`);
    if (suite.worker) check(workers.has(suite.worker), `benchmarks/${suiteSlug}/suite.yaml: unknown worker '${suite.worker}'`);
    if (suite.stage) check(stageNames.has(suite.stage), `benchmarks/${suiteSlug}/suite.yaml: unknown stage '${suite.stage}'`);

    const configNames = new Set();
    for (const cfg of suite.configurations ?? []) {
      check(!configNames.has(cfg.name), `benchmarks/${suiteSlug}/suite.yaml: duplicate configuration '${cfg.name}'`);
      configNames.add(cfg.name);
      for (const wo of cfg.workers ?? []) {
        check(workers.has(wo.worker), `benchmarks/${suiteSlug}/suite.yaml: unknown worker '${wo.worker}' in configuration '${cfg.name}'`);
        check((wo.model !== undefined) !== (wo.harness !== undefined), `benchmarks/${suiteSlug}/suite.yaml: worker '${wo.worker}' must declare model XOR harness`);
      }
    }

    const listedTasks = suite.tasks ?? [];
    const fileTasks = listYamlFiles(path.join(suiteDir, "tasks"));
    check(
      JSON.stringify([...listedTasks].sort()) === JSON.stringify(fileTasks),
      `benchmarks/${suiteSlug}/suite.yaml: tasks list [${listedTasks.join(", ")}] must match tasks/*.yaml [${fileTasks.join(", ")}] 1:1`,
    );

    for (const taskSlug of listedTasks) {
      const tp = path.join(suiteDir, "tasks", `${taskSlug}.yaml`);
      if (!fs.existsSync(tp)) continue;
      const task = parseYaml(fs.readFileSync(tp, "utf8"), tp);
      check(Boolean(task.title) && Boolean(task.prompt) && Boolean(task.successCriteria), `benchmarks/${suiteSlug}/tasks/${taskSlug}.yaml: title, prompt, and successCriteria are required`);
      for (const ref of task.startingRepoRefs ?? []) {
        if (typeof ref === "string") {
          check(SHA_REF_RE.test(ref), `tasks/${taskSlug}.yaml: invalid startingRepoRefs '${ref}'`);
        } else if (ref && typeof ref === "object") {
          check(HEX40_RE.test(ref.ref ?? ""), `tasks/${taskSlug}.yaml: invalid 40-char commit SHA '${ref.ref}'`);
        }
      }
    }
  }

  if (errors.length > 0) {
    console.error(`Open Factory Spec validation FAILED (${errors.length} error(s)):`);
    for (const err of errors) console.error(`  - ${err}`);
    process.exit(1);
  }

  console.log(
    `Open Factory Spec validation PASSED (${workerNames.length} workers, ${stageNames.size} stages, ${runnerNames.length} runners).`,
  );
}

validate();
