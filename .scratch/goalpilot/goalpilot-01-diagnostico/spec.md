# Spec: GoalPilot AI · 01 · Learning Goal & Diagnostic

Status: ready-for-agent

## Problem Statement

An independent learner often starts with a broad intention such as "I want to learn photography" or "I want to learn English", without knowing how much time to commit each week, what concrete outcome to aim for, how to tell whether they are making progress, or what first step to take. Without a structured intake that grounds the ambition in their real weekly availability and a clear success criterion, any study plan quickly collapses.

## Solution

Provide an authenticated, subscriber-gated **Diagnostic** workspace where the **Coach** conducts a turn-by-turn guided conversation in the **User**'s active **Locale** (`pt-BR` or `en`) alongside an editable live summary card. As the **User** shares their interests, experience, and weekly routine, the **Coach** helps turn a vague intention into a concrete **Learning Goal** with a target date, a shared Monday-to-Sunday **Study Schedule** with timezone, an observable success criterion (with an optional or pending **Baseline**), and an agreed first **Challenge**. In-progress **Diagnostic** conversations remain in browser state until confirmation; once confirmed, the **User**'s **Study Schedule** and **Learning Goal** are persisted transactionally and displayed on the dashboard, where goals can be reviewed, edited, or deleted.

## User Stories

1. As an authenticated **User** with an active **Subscription**, I want to open a dedicated **Diagnostic** route from the dashboard or sidebar, so that I can turn a vague learning intention into a structured **Learning Goal**.
2. As an authenticated **User** without an active **Subscription**, I want to see a clear upgrade call-to-action directing me to billing when attempting to start a **Diagnostic** or modify goals, while still viewing my previously saved **Learning Goals** in read-only mode, so that I understand what requires an active **Subscription** without losing access to my history.
3. As a **User** in the **Diagnostic**, I want to describe what I want to learn in my own words, so that the **Coach** asks targeted follow-up questions about my interests, current level, and target outcome instead of forcing me into a rigid quiz.
4. As a **User** whose active **Locale** is `pt-BR` or `en`, I want the **Coach** to conduct the entire **Diagnostic** in my active **Locale**—even when my **Learning Goal** is to learn another language—so that the guidance stays clear and consistent with the interface.
5. As a **User** in the **Diagnostic**, I want to see a live editable summary card alongside the conversation update as details emerge, so that I can inspect and directly refine any field at any point without waiting for the chat to end.
6. As a **User**, I want to enter my available study minutes per day of the week (Monday through Sunday) and my timezone (auto-detected from the browser and editable) in a single **Study Schedule**, so that my routine is captured realistically across the week.
7. As a **User** creating a second or subsequent **Learning Goal**, I want my existing **Study Schedule** to pre-populate automatically and stay shared across my goals, so that I do not have to re-enter my weekly routine from scratch.
8. As a **User** who does not know how to measure progress numerically yet, I want the **Coach** to distinguish a long-term outcome (such as a portfolio of ten portraits) from a first **Challenge** (such as taking one portrait in natural light), suggest an observable criterion (rubric or pass/fail), and allow the **Baseline** to remain marked as pending, so that lack of an initial metric does not block me from starting.
9. As a **User** who proposes a target date that is infeasible given my **Study Schedule** and goal scope, I want to receive a clear workload feasibility alert with concrete options to adjust the target date or narrow the scope before confirming, so that I do not commit to an unrealistic deadline.
10. As a **User** whose **Coach** AI request fails or times out mid-conversation, I want to see a clear error message with a retry button in the chat while keeping the live summary card fully editable manually, so that I can still complete and save my **Learning Goal** without relying on AI availability.
11. As a **User** who closes or leaves an incomplete **Diagnostic**, I want nothing persisted to the database prematurely, so that half-finished exploratory chats do not clutter my dashboard.
12. As a **User** confirming my **Learning Goal**, I want the system to validate all required fields (desired outcome, valid future target date, **Study Schedule** weekly availability, and timezone) and save my **Learning Goal**, **Study Schedule**, and agreed first **Challenge** atomically before redirecting me to the dashboard.
13. As a **User** on the dashboard, I want to see each saved **Learning Goal** with its target date, success criterion, **Baseline** value (explicitly showing `"Pending"` when absent), and agreed first **Challenge**, so that I immediately recognize my starting point.
14. As an active subscriber on the dashboard, I want to edit basic fields of an existing **Learning Goal** (target date and shared **Study Schedule** availability) or delete a goal, so that my records stay accurate when my plans change.
15. As a **User**, I want strict isolation between accounts on every read, write, and AI request, so that no other **User** can view, modify, or delete my **Learning Goals** or **Study Schedule**.
16. As a product operator, I want every AI **Diagnostic** turn to emit structured observability telemetry (provider, model, token usage/estimated cost, latency, failures) and persist minimal, free-text-free analytics events (such as `diagnostic_completed`), so that pilot usage, reliability, and unit economics can be measured from Stage 01 onward.

## Implementation Decisions

- **Domain Terminology & ADR Alignment**:
  - Use canonical **GLOSSARY** terms across schemas, server modules, UI copy, and telemetry: **Learning Goal**, **Diagnostic**, **Coach**, **Study Schedule**, **Challenge**, **Baseline**, **User**, **Subscription**, **Locale**, **ObservabilityProvider**, and **CorrelationContext**.
  - Follow **ADR 0002**: use the Vercel AI SDK inside an authenticated Next.js Route Handler for synchronous turn-by-turn **Diagnostic** coaching and structured summary extraction, keeping Inngest `step.ai.infer` reserved for durable asynchronous workflows in later stages.
- **Database Schema & Persistence**:
  - Extend the Drizzle PostgreSQL schema with three user-owned tables linked to the **User** record with cascading deletion:
    - **Study Schedule** (one per **User**, unique on user ID): stores the **User**'s IANA timezone and available minutes for each day of the week (Monday through Sunday), shared across all **Learning Goals**.
    - **Learning Goal** (many per **User**): stores desired outcome, future target date, optional current level, success criterion/indicator, optional target value, optional **Baseline** value plus an explicit pending indicator state when omitted, and the agreed first **Challenge** summary/description.
    - **Learning Analytics Event** (append-only, zero free-text fields): stores internal identifiers (user ID, optional goal ID), event type (`diagnostic_completed`, AI turn usage/failure), minimal numeric/categorical metadata (provider, model, tokens, latency, success/error status), and timestamp.
  - Confirmation of a **Learning Goal** executes in a single database transaction that upserts the **Study Schedule**, inserts the **Learning Goal**, and records the `diagnostic_completed` analytics event.
- **Subscription & Access Control Boundaries**:
  - Route protection and session enforcement build on the existing proxy and authenticated app layout group.
  - Every **Diagnostic** AI endpoint, goal creation, goal update, and goal deletion enforces `hasActiveProSubscription` (`pro` plan with `active` or `trialing` status) on the server, returning `403` on unauthorized mutations or AI turns.
  - Dashboard read queries enforce ownership by authenticated user ID only, allowing canceled or lapsed **Users** to read existing **Learning Goals** in read-only mode while rendering a clear billing upgrade prompt on creation/edit surfaces.
- **Interactive Diagnostic AI Contract & Fallback**:
  - Expose an authenticated POST Route Handler for **Diagnostic** turns that validates conversation messages, current summary draft state, and active **Locale** with Zod.
  - Reuse the platform's existing AI provider/model/API-key resolution strategy (`AI_DEFAULT_PROVIDER`, `AI_DEFAULT_MODEL`, and provider key env vars) and instruct the model to reply strictly in the active **Locale** (`pt-BR` or `en`) using structured output containing: the **Coach**'s next conversational reply, partial updates to the summary draft (outcome, suggested target date, current level, observable criterion, **Baseline** status, first **Challenge**), feasibility warning flags/reasons when timeline and weekly minutes conflict, and a readiness flag indicating required fields are complete.
  - Enforce server-side feasibility validation comparing total weeks until target date and weekly available minutes so unrealistic timelines trigger an explicit warning and adjustment choices even if the user edits fields manually.
  - Keep **Diagnostic** chat messages and draft state exclusively in client state until final confirmation (no server draft table). On AI error or timeout, return a sanitized error payload so the UI offers a retry action in the chat while keeping every field in the summary card manually editable and submittable.
- **Feature Slice, Mutations, Goals Route & Dashboard Overview**:
  - Organize all business rules, DAL queries, Server Actions, Zod schemas, and client leaves inside a dedicated vertical feature module following the repository's strict client/server import boundaries.
  - Add a dedicated protected route for **Learning Goal** management (`/goals`) and a dedicated protected route for creating a **Learning Goal** via the **Diagnostic** workspace (`/goals/new`), both linked from the sidebar and dashboard overview, redirecting to `/goals` upon confirmation.
  - Design all **Diagnostic**, **Learning Goal**, and **Study Schedule** surfaces mobile-first (390×844 and up): render Coach/Summary tabs on `< lg` screens (keeping both mounted so chat transcripts persist across tab switches) and two side-by-side columns on `lg+`, responsive schedule grids without clipping, wrappable badges/titles, schedule card prioritized above goals on mobile, and mobile-friendly edit/delete dialogs.
  - Keep `/dashboard` lightweight with a concise Goals Overview card (active goal count, weekly study hours, and direct links to `/goals` and `/goals/new` or `/billing`), alongside plan status and session details, reserving `/dashboard` for the Stage 03 Today view.
- **Observability & Localization**:
  - Wrap AI turns and transactional mutations with the existing observability logger and OpenTelemetry tracer, propagating **CorrelationContext** and recording provider, model, token usage, estimated cost metadata, duration, and error outcomes without logging free-text user prose to analytics storage.
  - Register a dedicated i18n message namespace across both `en` and `pt-BR` catalogs, exposed to the authenticated app route-group client provider so all labels, validation warnings, `"Pending"` states, and fallback messages render cleanly in both locales.

## Testing Decisions

- **Guiding Principle**: Test only external behavior at the highest realistic boundaries—avoid asserting on prompt wording, internal helper decomposition, or mocked database behavior when real `postgres-test` is available.
- **Selected Testing Seams**:
  1. **Domain & Transactional Persistence Seam (`postgres-test`)**: Test schema validation, workload feasibility calculations, **Study Schedule** upsert + **Learning Goal** creation + `diagnostic_completed` event persistence, `"Pending"` **Baseline** handling, edit/delete mutations, and cross-user isolation directly against real ephemeral PostgreSQL (`createTestDb()`), modeled after the existing billing server integration tests.
  2. **HTTP & Server Action Authorization Seam**: Test the **Diagnostic** Route Handler and Goal Server Actions at their input/output boundaries with real auth session and `hasActiveProSubscription` checks (mocking only the external Vercel AI SDK provider response/failure), verifying `401`/`403` enforcement, active **Locale** propagation, AI failure fallback behavior, and observability/analytics event emission.
  3. **Interactive Diagnostic UI Seam (`jsdom` + Testing Library)**: Test the **Diagnostic** workspace component (chat turn updates populating the live editable card, infeasible deadline warning display, AI failure retry + manual completion path, and unsubscribed CTA state) with mocked network/action handlers, modeled after existing billing/auth component tests.
  4. **End-to-End Browser Journey Seam (`Playwright`)**: Test the full browser journey across `pt-BR` and `en`—unsubscribed user blocked with billing CTA and read-only existing goals; subscribed user navigating to the **Diagnostic** route, completing a goal with pending **Baseline** and Monday–Sunday **Study Schedule**, confirming persistence on the dashboard, editing/deleting, and verifying cross-user isolation—modeled after the existing billing and dashboard E2E specs.
- **i18n Consistency**: Rely on the existing i18n routing test suite to verify key parity between `en` and `pt-BR` for the new namespace.

## Out of Scope

- Generating a multi-milestone **Learning Roadmap** or weekly **Challenge** schedules (Stage 02).
- Executing challenges, logging **Practice Records**, or comparing **Reference Challenge** attempts (Stages 03–04).
- Weekly reviews, replanning, or distributing weekly hours across multiple simultaneous **Learning Goals** (Stages 05–06).
- Reviewing uploaded **Practice Samples** (Stage 07), enforcing **Learning Credit** quotas/weights (Stage 08), or public unauthenticated demo/pricing experiments (Stage 09).
- Database persistence for incomplete/abandoned **Diagnostic** chat transcripts.

## Further Notes

- Adding the Vercel AI SDK (`ai` plus provider adapters matching `openai`, `gemini`, and `anthropic`) is an explicit dependency addition authorized by ADR 0002; ensure the app continues to boot and pass tests without provider API keys configured in CI/local environments.
- This spec replaces the initial Stage 01 refinement draft and is ready for `/to-tickets` decomposition into vertical tracer-bullet issues.
