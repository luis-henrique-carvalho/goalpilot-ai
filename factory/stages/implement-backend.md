# Stage: Backend & Domain Implementation

Implement backend tickets one tracer bullet at a time inside `.worktrees/<feature-slug>`:

1. Ensure `.worktrees/<feature-slug>` exists on `feat/<feature-slug>` with `.env`
   copied and dependencies linked (`pnpm --dir .worktrees/<feature-slug> install --frozen-lockfile --prefer-offline`).
2. Follow TDD (`.agents/skills/tdd/SKILL.md`): write failing unit or
   `createTestDb()` integration tests first, implement inside
   `src/features/<feature>/server/` and `src/db/`, and refactor with Deep Modules /
   SOLID / Ponytail.
3. Apply any protected config edits (`.agents/scripts/guard_protected_files.py`)
   from the foreground Foreman so interactive approval prompts never time out.
4. Run `./.agents/scripts/verify.sh --quick` inside `.worktrees/<feature-slug>`
   and commit each passing ticket individually (`feat(<slug>): <summary>`).
