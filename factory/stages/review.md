# Stage: Unbiased 100%-Coverage Code Review

Run a fresh-context, unbiased review on the frozen branch diff (`feat/<feature-slug>` vs `main`):

1. Execute OCR delegation (`.agents/skills/open-code-review-delegate/SKILL.md`):
   - `ocr delegate preview --from main --repo .worktrees/<feature-slug> --format json`
   - `ocr delegate rule --from main --format json <all reviewable paths...>`
2. Inspect **100% of `reviewable_files`** diffs with `git --no-pager`.
3. Verify Spec compliance + repo standards (`.agents/skills/code-review/SKILL.md`)
   and check for over-engineering (`~/.gemini/config/plugins/ponytail/skills/ponytail-review/SKILL.md`).
4. If `Critical` or `High` findings exist, route back to `implement_backend` or
   `implement_frontend`, re-verify once, and push fixes to the open PR.
