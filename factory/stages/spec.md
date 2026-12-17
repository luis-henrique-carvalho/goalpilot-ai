# Stage: Alignment, Spec & Tickets

Align product/UX/architecture decisions with the user before writing code:

1. Run interactive alignment (`.agents/skills/grill-with-docs/SKILL.md`) using
   `ask_question` for every round (recommended option first, prefixed with
   `(Recommended)`). Update `GLOSSARY.md` and `docs/adr/` lazily when new domain
   terms or decisions are resolved.
2. Check `.scratch/goalpilot/PRD/custos.md` before proposing credit weights or
   quotas.
3. Write the spec (`.agents/skills/to-spec/SKILL.md`) at
   `.scratch/<feature-slug>/spec.md` (or `.scratch/goalpilot/<feature-slug>/spec.md`
   for GoalPilot MVP stages).
4. Pause at the `scope_and_schema_signoff` gate to confirm scope before or right
   after splitting tracer-bullet tickets under `issues/<NN>-<slug>.md`
   (`.agents/skills/to-tickets/SKILL.md`).
5. Commit docs first on `feat/<feature-slug>`: `docs(<slug>): add spec and tickets`.
