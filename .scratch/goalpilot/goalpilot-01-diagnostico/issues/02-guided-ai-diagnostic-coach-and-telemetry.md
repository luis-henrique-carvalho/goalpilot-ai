# 02: Guided AI Coach Diagnostic Conversation & Live Summary Sync

**What to build:** Add the interactive turn-by-turn **Diagnostic** conversation powered by the **Coach** alongside the live editable summary card on the goal-creation route: install and integrate the Vercel AI SDK inside an authenticated POST Route Handler (per ADR 0002), reusing the platform's AI provider/model/API-key resolution (`AI_DEFAULT_PROVIDER`, `AI_DEFAULT_MODEL`, provider keys) and responding strictly in the **User**'s active **Locale** (`pt-BR` or `en`). Return structured outputs containing the **Coach**'s next question, partial updates to the summary card (distinguishing the final outcome from a concrete first **Challenge**, suggesting an observable criterion when numeric metrics are missing, and flagging infeasible target dates), keep chat transcripts purely in browser state until confirmation, provide a retryable error fallback that preserves full manual editing on AI failure, and emit structured observability telemetry plus minimal AI usage/failure analytics events.

**Blocked by:** 01: Learning Goal & Study Schedule Creation + Dashboard Persistence

**Status:** ready-for-agent

- [ ] Authenticated **Diagnostic** POST endpoint enforces session authentication and `hasActiveProSubscription` (`403` when inactive), returning structured **Coach** replies and partial summary card updates in the active **Locale** (`pt-BR` or `en`)
- [ ] **Diagnostic** conversation guides vague intentions (e.g., learning photography) into a clear long-term outcome, an agreed first **Challenge**, an observable success criterion (with **Baseline** optionally `"Pending"`), and feasibility feedback when routine and target date conflict
- [ ] Incomplete **Diagnostic** chat messages and draft state remain strictly in browser memory and are never persisted to PostgreSQL prior to confirmation
- [ ] On AI provider error, missing key, or timeout, the UI displays a clear retry control in the chat while keeping all summary card fields manually editable and submittable
- [ ] Every AI **Diagnostic** turn records structured logs and OpenTelemetry spans (provider, model, tokens/estimated cost, latency, error outcome) and persists free-text-free AI usage/failure analytics events
- [ ] Boundary tests for the **Diagnostic** Route Handler verify `401`/`403` enforcement, active **Locale** propagation, structured output handling, error fallback, and telemetry emission (mocking only the external AI SDK model call), and component tests verify live card synchronization and AI-failure manual completion
