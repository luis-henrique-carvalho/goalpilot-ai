---
name: Implementation Quality
description: >-
  Evaluates whether implementation stages produce focused, boundary-safe
  Next.js 16 diffs backed by TDD tests and passing verify.sh --quick evidence.
stages:
  - implement_backend
  - implement_frontend
labels:
  - value: approve
    score: 1.0
    description: Diff is focused, respects feature/DAL boundaries, and passes verify.sh --quick.
  - value: needs_work
    score: 0.5
    description: Functional change, but test evidence, i18n sync, or edge-case checks are incomplete.
  - value: block
    score: 0.0
    description: Violates client/server isolation, skips required checks, or introduces out-of-scope churn.
passingScore: 0.8
samplingRate: 100
---

# Rubric

Evaluate the completed `implement_backend` or `implement_frontend` run against
`docs/agents/architecture.md` and the active ticket under `.scratch/`:

1. **Scope & diff discipline:** Confirm only files required by the ticket were
   modified inside `.worktrees/<feature-slug>`, with no protected config edits
   bypassing foreground approval.
2. **Next.js 16 boundaries:** Verify `components/` and `hooks/` never import
   `*.server*`, `@/db`, `drizzle-orm`, or `postgres`, and that DAL/Server Actions
   enforce session authorization and Zod validation.
3. **Verification evidence:** Confirm `./.agents/scripts/verify.sh --quick`
   executed after the final edit with zero failing or skipped tests.
4. Return `approve` only when the ticket commit is merge-ready; return
   `needs_work` for incomplete evidence; return `block` for boundary or
   correctness failures.
