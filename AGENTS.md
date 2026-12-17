<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# GoalPilot AI

GoalPilot AI is a learning coach for independent learners. The roadmap shows milestones through the target date and detailed challenges for the current week only. Track practice frequency separately from performance on comparable attempts. The learner approves changes to the schedule.

## Product work

- **Scope and status** — Start with the [MVP index](.scratch/README.md#goalpilot-mvp-roadmap), then read the selected stage spec and the relevant section of the [product requirements](.scratch/goalpilot/PRD/prd.md). Check the implementation before describing a capability as shipped. A draft records open questions.
- **Refinement** — Work on one stage at a time. For `$grill-me` or `/grill-with-docs`, record decisions in that stage’s spec. Wait for the user to confirm scope before turning it into tickets.
- **Costs and billing** — Consult the [measurement plan](.scratch/goalpilot/PRD/custos.md) before proposing credit weights or quotas. Derive them from measured usage.
- **Project identity** — Use GoalPilot AI in product copy and documentation. Treat inherited examples as technical references. Preserve existing infrastructure identifiers such as `notebookai` unless the task includes their migration.

## Agent skills

### Issue tracker

For GoalPilot stages, use `.scratch/goalpilot/<feature-slug>/spec.md` and sibling `issues/<NN>-<slug>.md` files. Use the stage directory name as the branch and worktree slug. For these stages, resolve the generic `.scratch/<feature-slug>/` paths in [tracker conventions](docs/agents/issue-tracker.md) and workflow instructions under `.scratch/goalpilot/`.

### Domain docs

Single-context layout (`GLOSSARY.md` and `docs/adr/` at the repo root). See `docs/agents/domain.md`.

### Architecture & boundaries

Vertical features under `src/features/<feature>/` (Next.js 16 App Router, RSC + DAL + Server Actions + Drizzle). See `docs/agents/architecture.md`.

### Antigravity factory & runtime mapping

The engineering workflow follows the **Open Factory Spec v0.2.0** tree rooted at [`factory/factory.yaml`](factory/factory.yaml) (`workers/`, `stages/`, `runners/`, `scorers/`, `benchmarks/`). Execute every multi-file feature — both via `/grill-with-docs` → `/to-spec` → `/to-tickets` → `/implement`/`/implement-spec` and plain-text feature requests — by running the `blueprint` locally in Antigravity (never implement multi-file features solo in the foreground):

- **Skill & tracker mapping**: `"Call the Skill tool with <name>"` → `read_file` on `.agents/skills/<name>/SKILL.md` (fallback `~/.gemini/config/skills/<name>/SKILL.md` or `~/.gemini/config/plugins/*/skills/<name>/SKILL.md`). Always resolve specs and tickets under `.scratch/` (never `docs/plans/`, `docs/specs/`, or `docs/tickets/`).
- **Human gates & alignment**: run every `/grill-with-docs`, `/to-tickets`, and blueprint `gate` via `ask_question` (recommended option first, prefixed with `(Recommended)`); fall back to plain text only if `ask_question` fails.
- **Worktrees & subagent delegation**: create `.worktrees/<feature-slug>` on `feat/<feature-slug>`, copy `.env`, and run `pnpm --dir .worktrees/<feature-slug> install --frozen-lockfile --prefer-offline`. Dispatch `factory/workers/<name>/worker.md` roles via `invoke_subagent` (`Model="flash"` by default for `researcher`, `frontend-builder`, `test-verifier`, and small/medium well-specified tickets; `Model="inherit"` for `spec-writer`, complex `backend-builder` tickets, and independent `reviewer`). Pass `.worktrees/<feature-slug>`, `.scratch/`, `docs/agents/architecture.md`, `DESIGN.md`, and each worker's required `.agents/skills/` paths. Keep parallel writers disjoint inside `.worktrees/<feature-slug>` (`Workspace="inherit"`) or merge `Workspace="share"` branches onto `feat/<feature-slug>` one ticket at a time.
- **Tests & DB port**: Vitest and Playwright manage ephemeral `postgres-test` (`docker-compose.test.yml`, port `5437`) automatically; run DB/E2E suites one worktree at a time (use `pnpm db:up` for dev Postgres on `5436`).

### Verification, review & closeout

Run `./.agents/scripts/verify.sh --quick` on intermediate tickets and commit each passing ticket separately on `feat/<feature-slug>` (`docs(<slug>): ...`, then `feat(<slug>): ...`). Apply edits matched by `.agents/scripts/guard_protected_files.py` from the foreground coordinator so approval prompts do not time out in subagents. Sensitive commits and protected configs are guarded via `.agents/hooks.json`.

At feature closeout, run `./.agents/scripts/verify.sh --e2e` once via `test-verifier` when UI/auth/routes changed (otherwise `./.agents/scripts/verify.sh`), push `feat/<feature-slug>`, and open `/pr` (`gh pr create`). Then dispatch a fresh, unbiased `reviewer` subagent (`ocr delegate preview --from main --repo .worktrees/<feature-slug> --format json`, `ocr delegate rule --from main --format json ...`, 100% `reviewable_files` coverage), fix `Critical`/`High` findings, re-verify once, and push updates before merge, `git worktree remove .worktrees/<feature-slug>`, and `/retro`. Evaluate runs against `factory/scorers/` and validate changes to `factory/` with `node ./.agents/scripts/validate-factory.mjs`. For standalone bugs or periodic architecture upkeep, use `.agents/skills/diagnosing-bugs/SKILL.md` and `.agents/skills/improve-codebase-architecture/SKILL.md`.
