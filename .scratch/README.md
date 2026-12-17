# GoalPilot AI — Execution Roadmap

Execution index for `.scratch/` specs and vertical-slice tickets, preserving `<feature-slug>` directory names to match `feat/<feature-slug>` branches and `.worktrees/<feature-slug>`.

> **Verification constraint:** Multiple worktrees may edit code concurrently, but run `./.agents/scripts/verify.sh` (Vitest Postgres integration and Playwright E2E) **one worktree at a time**, as `postgres-test` binds host port `5437`.

---

## GoalPilot Product Docs

- [PRD — Documento de Requisitos do Produto](./goalpilot/PRD/prd.md)
- [Custos e Cotas por Assinante](./goalpilot/PRD/custos.md)
- [Glossário de Domínio](../GLOSSARY.md)

---

## GoalPilot MVP Roadmap

Each stage starts as a `draft` spec under `.scratch/goalpilot/` for refinement with `/grill-with-docs` → `/to-spec` → `/to-tickets` before implementation. Stage `07` can be refined in parallel with `05` once `04` is defined; external paid pilot access depends on `09`.

| Order | Spec | Branch | Depends On | Status | Summary |
|---|---|---|---|---|---|
| 01 | [goalpilot-01-diagnostico](./goalpilot/goalpilot-01-diagnostico/spec.md) | `feat/goalpilot-01-diagnostico` | — | `done` | Transformar uma intenção vaga em uma meta com prazo e critério de sucesso |
| 02 | [goalpilot-02-roadmap-v3](./goalpilot/goalpilot-02-roadmap-v3/spec.md) | `feat/goalpilot-02-roadmap-v3` | `01` | `ready-for-agent` | Navegação unificada, wizard em 3 passos, esqueleto completo com JIT, Coach só na prévia e Estúdio Variante C |
| 03 | [goalpilot-03-hoje](./goalpilot/goalpilot-03-hoje/spec.md) | `feat/goalpilot-03-hoje` | `02` | `draft` | Executar o desafio do dia com orientação contextual e acesso à agenda |
| 04 | [goalpilot-04-progresso](./goalpilot/goalpilot-04-progresso/spec.md) | `feat/goalpilot-04-progresso` | `03` | `draft` | Confirmar um relato livre e comparar tentativas sem confundir prática com melhora |
| 05 | [goalpilot-05-revisao](./goalpilot/goalpilot-05-revisao/spec.md) | `feat/goalpilot-05-revisao` | `04` | `draft` | Transformar o histórico em uma próxima semana ajustada e aprovada |
| 06 | [goalpilot-06-agenda](./goalpilot/goalpilot-06-agenda/spec.md) | `feat/goalpilot-06-agenda` | `05` | `draft` | Conciliar metas simultâneas e acompanhar pausas, retomadas e encerramentos |
| 07 | [goalpilot-07-amostras](./goalpilot/goalpilot-07-amostras/spec.md) | `feat/goalpilot-07-amostras` | `04` | `draft` | Receber feedback opcional sobre texto, código, imagem ou fala |
| 08 | [goalpilot-08-custos](./goalpilot/goalpilot-08-custos/spec.md) | `feat/goalpilot-08-custos` | `06`, `07` | `draft` | Medir o custo do acompanhamento e testar limites com os dados obtidos |
| 09 | [goalpilot-09-piloto](./goalpilot/goalpilot-09-piloto/spec.md) | `feat/goalpilot-09-piloto` | `08` | `draft` | Demonstrar a experiência, cobrar a assinatura e medir a primeira renovação |

---

## Completed Boilerplate Baseline

Archived boilerplate specs under `.scratch/boilerplate /` (inherited from NotebookAi and already implemented in the codebase).

| Order | Spec | Branch | Status | Tickets |
|---|---|---|---|---|
| 0 | [auth-i18n](./boilerplate%20/auth-i18n/spec.md) | `feat/auth-i18n` | `done` | [01](./boilerplate%20/auth-i18n/issues/01-i18n-routing-and-landing.md), [02](./boilerplate%20/auth-i18n/issues/02-better-auth-backend-and-emails.md), [03](./boilerplate%20/auth-i18n/issues/03-auth-pages-shadcn-blocks.md), [04](./boilerplate%20/auth-i18n/issues/04-protected-dashboard-and-e2e.md) |
| 1 | [account-security](./boilerplate%20/account-security/spec.md) | `feat/account-security` | `done` | [01](./boilerplate%20/account-security/issues/01-harden-utility-apis-and-healthcheck.md), [02](./boilerplate%20/account-security/issues/02-active-sessions-and-connected-accounts.md), [03](./boilerplate%20/account-security/issues/03-self-service-account-deletion.md) |
| 2 | [s3-storage](./boilerplate%20/s3-storage/spec.md) | `feat/s3-storage` | `done` | [01](./boilerplate%20/s3-storage/issues/01-local-versitygw-and-storage-helpers.md), [02](./boilerplate%20/s3-storage/issues/02-profile-avatar-upload-and-streaming.md) |
| 3 | [ai-inngest](./boilerplate%20/ai-inngest/spec.md) | `feat/ai-inngest` | `done` | [01](./boilerplate%20/ai-inngest/issues/01-inngest-step-ai-provider-and-job.md), [02](./boilerplate%20/ai-inngest/issues/02-authenticated-ai-trigger-action.md) |
| 4 | [stripe-billing](./boilerplate%20/stripe-billing/spec.md) | `feat/stripe-billing` | `done` | [01](./boilerplate%20/stripe-billing/issues/01-billing-schema-plan-catalog-and-entitlements.md), [02](./boilerplate%20/stripe-billing/issues/02-checkout-portal-actions-and-billing-page.md), [03](./boilerplate%20/stripe-billing/issues/03-idempotent-webhook-sync-and-delete-cleanup.md), [04](./boilerplate%20/stripe-billing/issues/04-landing-pricing-and-dashboard-plan-card.md) |
| 5 | [dashboard-i18n-workflows](./boilerplate%20/dashboard-i18n-workflows/spec.md) | `feat/dashboard-i18n-workflows` | `done` | [01](./boilerplate%20/dashboard-i18n-workflows/issues/01-localize-dashboard-widgets.md), [02](./boilerplate%20/dashboard-i18n-workflows/issues/02-welcome-email-templates-and-inngest-hook.md) |
| 6 | [production-readiness](./boilerplate%20/production-readiness/spec.md) | `feat/production-readiness` | `done` | [01](./boilerplate%20/production-readiness/issues/01-error-boundaries-and-legal-pages.md), [02](./boilerplate%20/production-readiness/issues/02-seo-robots-sitemap-and-metadata.md), [03](./boilerplate%20/production-readiness/issues/03-drizzle-migrations-and-readme.md) |
| 7 | [observability](./boilerplate%20/observability/spec.md) | `feat/observability` | `done` | [01](./boilerplate%20/observability/issues/01-observability-core-logger-and-correlation.md), [02](./boilerplate%20/observability/issues/02-client-error-reporting-and-ingestion-api.md), [03](./boilerplate%20/observability/issues/03-local-otel-docker-profile-and-docs.md), [04](./boilerplate%20/observability/issues/04-auth-email-health-and-db-observability.md), [05](./boilerplate%20/observability/issues/05-billing-and-s3-observability.md), [06](./boilerplate%20/observability/issues/06-inngest-and-ai-correlation.md) |
| 8 | [lib-structure](./boilerplate%20/lib-structure/spec.md) | `feat/lib-structure` | `done` | [01](./boilerplate%20/lib-structure/issues/01-consolidate-lib-auth.md), [02](./boilerplate%20/lib-structure/issues/02-consolidate-email-billing-shared.md) |
