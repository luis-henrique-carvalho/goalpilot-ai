# Stage: End-of-Feature Verification

Run end-of-feature verification once inside `.worktrees/<feature-slug>`:

1. Execute `./.agents/scripts/verify.sh --e2e` when UI, auth, or routes changed,
   or `./.agents/scripts/verify.sh` when only non-UI logic changed.
2. Confirm every BDD acceptance criterion in `.scratch/<feature-slug>/spec.md` and
   `.scratch/<feature-slug>/issues/*.md` passes without skipped or relaxed assertions.
3. Once verification passes, the Foreman pushes `feat/<feature-slug>` and opens the
   PR (`.agents/skills/pr/SKILL.md` + `gh pr create`) so the diff is frozen for
   unbiased review.
