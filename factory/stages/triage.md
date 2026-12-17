# Stage: Triage & Codebase Research

Map the blast radius of the incoming request before proposing changes:

1. Check `GLOSSARY.md`, `docs/adr/`, and (for product stages) `.scratch/README.md` +
   `.scratch/goalpilot/PRD/prd.md`.
2. Inspect affected files under `src/features/<feature>/`, `src/app/`, `src/db/`,
   `messages/`, and `e2e/`.
3. Classify the request for the next stage:
   - `spec`: multi-file feature, new screen/flow, schema/API/auth/billing change, or
     ambiguous requirements needing `ask_question` alignment.
   - `implement_backend`: well-defined single-layer backend/bug-fix task.
   - `implement_frontend`: well-defined UI-only fix or component task.
   - `handoff`: pure question, standalone research, or blocked request.
