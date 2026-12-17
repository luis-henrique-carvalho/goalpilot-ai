# Stage: Frontend & UI Implementation

Implement UI and App Router tickets inside `.worktrees/<feature-slug>`:

1. Follow `DESIGN.md`, `docs/agents/architecture.md`, and React/Web guidelines;
   keep `components/` and `hooks/` isolated from `*.server*`, `@/db`, and Drizzle.
2. Synchronize `messages/en/<ns>.json` and `messages/pt-BR/<ns>.json`, register
   namespaces in `src/i18n/messages.ts`, and expose client namespaces in the
   matching route-group `pickMessages(...)`.
3. Audit modified UI files against `.agents/skills/web-design-guidelines/SKILL.md`.
4. Run `./.agents/scripts/verify.sh --quick` inside `.worktrees/<feature-slug>`
   and commit each passing ticket individually (`feat(<slug>): <summary>`).
