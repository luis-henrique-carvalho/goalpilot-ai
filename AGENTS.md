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

### Antigravity workflow & subagents

Follow `docs/agents/workflow.md` on **every** multi-file feature — both via `/grill-with-docs` → `/to-spec` → `/to-tickets` → `/implement`/`/implement-spec` **and** on planning or direct free-form feature requests:

- **Plan & align in `.scratch/`**: dispatch `codebase-researcher` first, then run `/grill-with-docs` → `/to-spec` → `/to-tickets` under the feature directory defined above (never `docs/plans/`, `docs/specs/`, or `docs/tickets/`). Use `ask_question` for every interview and ticket-review round so choices render in Antigravity's interactive UI; fall back to plain text only if `ask_question` fails.
- **Mandatory subagents & per-ticket commits**: delegate implementation inside `.worktrees/<slug>` using `Model="flash"` by default (`test-verifier`, `codebase-researcher`, and small/medium well-specified builder tickets) and reserve `Model="inherit"` for complex backend/architecture tickets and independent OCR review; consolidate small/medium tickets into fewer hops when appropriate, pass `.scratch/` and required `.agents/skills/<name>/SKILL.md` paths, and commit each completed ticket separately on `feat/<slug>` once its `--quick` check passes.

### Verification & code review

Run `./.agents/scripts/verify.sh --quick` on intermediate tickets, and run `./.agents/scripts/verify.sh --e2e` **once** at the end of the feature (when UI/auth/routes changed) before opening the PR. Protected config/scripts and sensitive commits are guarded via `.agents/hooks.json` (edit protected config files from the foreground coordinator so approval prompts don't time out in background subagents). Work in `.worktrees/<slug>` on `feat/<slug>`, commit per ticket, push, and open `/pr` (`gh pr create`) first; then dispatch an **independent, unbiased review subagent** (fresh context, 100% `reviewable_files` coverage via `ocr delegate preview` / `rule`), fix `Critical`/`High` findings, re-verify once, and push updates to the PR before merge + `/retro`.
