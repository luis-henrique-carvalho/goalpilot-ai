# Stage: PR Push, Cleanup & Retro Handoff

Finalize delivery and capture learnings:

1. Ensure all commits (including review fixes) are pushed to `origin/feat/<feature-slug>`
   and the PR links `.scratch/<feature-slug>/spec.md` and verification evidence.
2. After merge (or when ready), clean up the worktree from the repo root:
   `git worktree remove .worktrees/<feature-slug>`.
3. Run `/retro` (`.agents/skills/retro/SKILL.md`) to turn recurring friction
   into deterministic checks or `factory/` / `AGENTS.md` improvements.
4. Report only directly observed file paths, symbols, implemented behavior, PR
   links, and post-edit verification results.
