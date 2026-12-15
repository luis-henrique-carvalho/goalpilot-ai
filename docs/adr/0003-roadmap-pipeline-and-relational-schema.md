# 0003: Normalized Roadmap Schema and Multi-Stage AI SDK Pipeline

Stage 02 initially stored each **Learning Roadmap** proposal as a single `content_json` text blob produced by one Inngest `step.ai.infer` call returning unstructured JSON text. As a partial evolution of [ADR 0002](./0002-vercel-ai-sdk-interactive-coach.md), we replace the monolithic `content_json` blob with normalized relational tables (`learning_roadmap_milestone` and `learning_roadmap_challenge`) plus proposal lineage (`parent_proposal_id`) and operational metadata, and adopt Inngest `step.ai.wrap` with Vercel AI SDK `Output.object` and provider-native search for multi-stage asynchronous **Learning Roadmap** generation while keeping synchronous interactive **Coach** turns on Vercel AI SDK Route Handlers.

## Considered Options

- **Keep `content_json` blob in `learning_roadmap_proposal`**: Simpler initial writes, but forces full-document JSON parsing/rewriting for incremental **Milestone** or **Challenge** edits, blocks foreign-key integrity between challenges and milestones, and prevents relational querying by downstream daily execution and weekly review stages.
- **Keep single-step `step.ai.infer` with JSON text prompting**: Reuses the boilerplate's single AI call, but lacks provider-enforced JSON schemas (`Output.object`), native web-search grounding citations, and separate deterministic/pedagogical verification stages with targeted repair.
- **Normalized relational tables + `step.ai.wrap` with Vercel AI SDK `Output.object`**: Preserves relational integrity via cascading foreign keys and explicit ordering, tracks version lineage through `parent_proposal_id`, and enables durable multi-stage AI execution with strict provider schemas and per-stage token accounting.

## Consequences

- `learning_roadmap_proposal` drops `content_json`; all roadmap persistence, approval, editing, copying, and test seeding operate exclusively on `learning_roadmap_milestone` and `learning_roadmap_challenge` within `FOR UPDATE` transactions (`learning_goal` → `study_schedule` → `learning_roadmap_proposal`).
- Any client or draft milestone identifiers are mapped to Postgres `uuid` primary keys on persistence and regenerated with remapped `milestone_id` and prerequisite references when cloning an active **Learning Roadmap**.
- Stage 02 AI generation can evolve into staged `step.ai.wrap` calls using `Output.object` without further schema migrations for core roadmap structure.
