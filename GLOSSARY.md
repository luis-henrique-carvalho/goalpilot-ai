# GoalPilot AI Domain Glossary

Canonical terms for learning and the services that support it.

## Learning

**Learning Goal** (meta de aprendizagem):
The outcome a **User** aims to achieve by an agreed date through learning, such as building a photography portfolio.
_Avoid_: Task, Topic

**Diagnostic** (diagnóstico):
The initial guided conversation with the **Coach** that turns a vague intention into a confirmed **Learning Goal** with a target date, **Study Schedule** availability, success criterion, optional **Baseline**, **Diagnostic Brief**, and first **Challenge**.
_Avoid_: Onboarding quiz, Course intake

**Diagnostic Brief** (briefing do diagnóstico):
The structured learner context captured during the **Diagnostic** (such as tools or stack, blockers, study preferences, and practical constraints) that informs **Learning Roadmap** generation and **Coach** adjustments.
_Avoid_: Raw transcript, Prompt notes

**Baseline** (linha de base):
The starting measurement or initial reference point for a **Learning Goal**'s success criterion, which may remain pending until the **User** completes an initial **Challenge**.
_Avoid_: Final target, Practice count

**Learning Roadmap** (roteiro de aprendizagem):
The sequence of **Milestones** leading to a **Learning Goal**, with detailed **Challenges** for the current week.
_Avoid_: Plan (reserved for billing)

**Milestone** (marco):
A sequenced capability phase of a **Learning Roadmap** toward a **Learning Goal**, defined by a target date, competency objective, and **Exit Proof**.
_Avoid_: Step, Week module, Course chapter

**Exit Proof** (prova de saída):
The concrete evidence and objective criteria showing a **User** has achieved a **Milestone**'s competency objective.
_Avoid_: Quiz score, Completion checkbox

**Coach** (coach):
The guide that proposes **Challenges**, reviews practice results and suggests adjustments to a **Learning Roadmap**.
_Avoid_: Course generator

**Study Schedule** (agenda de estudos):
The single schedule that distributes a **User**’s available study time across all active **Learning Goals**.
_Avoid_: Per-goal calendar

**Challenge** (desafio):
A concrete task that lets a **User** try or demonstrate a skill toward a **Learning Goal**, such as taking a portrait in natural light.
_Avoid_: Learning Goal

**Reference Challenge** (desafio de referência):
A repeatable **Challenge** used to compare performance across attempts under similar conditions.
_Avoid_: Practice frequency, Completion count

**Practice Record** (registro de prática):
A **User**-confirmed summary of their account of a practice attempt. A record can capture difficulty or effort without a performance score.
_Avoid_: Test score, Raw chat message

**Practice Sample** (amostra da prática):
An optional example of a **User**’s work (text, code, image or speech recording) submitted for feedback on a **Learning Goal**.
_Avoid_: Proof of completion

**Learning Credit** (crédito de aprendizagem):
A unit of monthly usage shared across creation of **Learning Roadmaps**, chat responses and reviews for all of a **User**’s **Learning Goals**.
_Avoid_: Token, Payment credit

**Roadmap Preview** (prévia do roteiro):
An editable outline of a **Learning Roadmap** showing its milestones and estimated cost in **Learning Credits** before the **User** authorizes generation.
_Avoid_: Completed roadmap

**Assessment Allowance** (franquia de avaliações):
The separate monthly allowance for feedback on **Practice Samples**.
_Avoid_: Learning Credit

## Platform

**User**:
A verified or pending person identity persisted in the auth database with a unique email address.
_Avoid_: Account (reserved for auth provider links), Member, Profile

**Account**:
An authentication provider credential or OAuth link (such as email/password or Google) attached to a **User**.
_Avoid_: User, Tenant, Workspace

**Session**:
An active, revocable authentication grant issued to a **User** and tracked by cookie and database token.
_Avoid_: Login state, Auth cookie alone

**Verification**:
A time-bounded single-use token record used to confirm email ownership or authorize password reset for a **User**.
_Avoid_: OTP code (when link-based), Confirmation object

**Locale**:
An active application language identifier (`en` or `pt-BR`) carried in the URL path prefix and user preference cookie.
_Avoid_: Lang, Language code, Region

**Plan**:
A server-defined billing tier (`free` or `pro`) mapped to Stripe price identifiers (`monthly` / `annual`) without trusting client-supplied prices.
_Avoid_: Tier object, Product SKU

**Subscription**:
A persisted Stripe billing lifecycle record (`active`, `trialing`, `past_due`, `canceled`, `incomplete`) owned by a **User**, including trial eligibility and period boundaries.
_Avoid_: Membership, Plan status alone

**StorageObject**:
A binary file stored in S3-compatible object storage under a **User**-scoped key, validated by MIME allowlist, size limit, and magic bytes.
_Avoid_: Attachment (unless domain-specific), Blob record

**BackgroundJob**:
A durable, step-based asynchronous Inngest workflow (such as email delivery or LLM inference) triggered by an authenticated server boundary or scheduled cron.
_Avoid_: Cron script, Queue item alone

**ObservabilityProvider**:
The configured telemetry backend mode (`none`, `otel`, or `sentry`) governing tracing, structured logging sinks, and client error reporting.
_Avoid_: Monitoring driver, APM adapter

**CorrelationContext**:
Request- and job-scoped execution metadata (`requestId`, `traceId`, `spanId`, **User** identifier, and **Locale**) propagated across HTTP boundaries and **BackgroundJob** invocations.
_Avoid_: Trace bag, Log context alone

**ClientErrorReport**:
A sanitized, size-bounded browser failure payload emitted by client error boundaries and forwarded to the active **ObservabilityProvider**.
_Avoid_: Crash dump, Frontend log
