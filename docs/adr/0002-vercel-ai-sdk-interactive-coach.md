# Vercel AI SDK for Synchronous Interactive Coaching

The boilerplate uses Inngest `step.ai.infer` for asynchronous background AI jobs, while Stage 01 introduces turn-by-turn **Diagnostic** coaching that must stream or return structured card updates interactively. We decided to use the Vercel AI SDK in authenticated Next.js Route Handlers for synchronous/interactive **Coach** turns and structured outputs, while keeping Inngest `step.ai.infer` for durable asynchronous workflows such as **Learning Roadmap** generation (Stage 02+).

## Considered Options

- **Inngest `step.ai.infer` with client polling**: Preserves a single AI transport, but adds polling latency and complexity to every interactive chat turn.
- **Vercel AI SDK in Route Handlers + Inngest for async jobs**: Gives low-latency structured responses for interactive **Diagnostic** and **Coach** chat while preserving durable retries for long-running generation.
