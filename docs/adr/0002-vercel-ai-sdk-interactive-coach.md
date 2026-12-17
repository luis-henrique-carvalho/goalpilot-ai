# Vercel AI SDK for Synchronous Interactive Coaching

The boilerplate uses Inngest `step.ai.infer` for asynchronous background AI jobs, while Stage 01 introduces turn-by-turn **Diagnostic** coaching that must stream or return structured card updates interactively. We decided to use the Vercel AI SDK in authenticated Next.js Route Handlers for synchronous/interactive **Coach** turns and structured outputs, while keeping Inngest `step.ai.infer` for durable asynchronous workflows such as **Learning Roadmap** generation (Stage 02+).

## Considered Options

- **Inngest `step.ai.infer` with client polling**: Preserves a single AI transport, but adds polling latency and complexity to every interactive chat turn.
- **Vercel AI SDK in Route Handlers + Inngest for async jobs**: Gives low-latency structured responses for interactive **Diagnostic** and **Coach** chat while preserving durable retries for long-running generation.

> **Partial evolution:** For Stage 02 **Learning Roadmap** generation, [ADR 0003](./0003-roadmap-pipeline-and-relational-schema.md) evolves asynchronous roadmap workflows from `step.ai.infer` + `content_json` to `step.ai.wrap` with Vercel AI SDK `Output.object` and normalized relational tables (`learning_roadmap_milestone` and `learning_roadmap_challenge`). Synchronous interactive **Coach** turns remain unchanged.
