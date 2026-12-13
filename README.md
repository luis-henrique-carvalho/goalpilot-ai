# GoalPilot AI

O GoalPilot AI é um coach de aprendizagem para quem estuda por conta própria. A proposta é ajudar a pessoa a decidir o que praticar hoje, perceber se está melhorando e ajustar a próxima semana ao tempo disponível.

[Visão do produto](.scratch/goalpilot/PRD/prd.md) · [Etapas do MVP](.scratch/README.md#goalpilot-mvp-roadmap) · [Glossário](GLOSSARY.md) · [Configuração local](#3-configure-your-environment)

## Como o coach funciona no MVP

1. **Definir a meta.** A pessoa conversa com o coach sobre o resultado desejado, o ponto de partida e a rotina. Juntos, definem como reconhecer o progresso.
2. **Planejar a prática.** O roadmap mostra os marcos até a meta. Só a semana atual recebe desafios detalhados.
3. **Acompanhar o desempenho.** A pessoa relata como foi a prática e confirma o resumo da IA. Pode repetir um desafio de referência quando quiser. O painel separa frequência de prática e evolução na habilidade.
4. **Ajustar a semana.** O coach explica o que sugere mudar com base nos resultados e na disponibilidade. A pessoa decide se aceita, edita ou recusa a proposta.

Por exemplo, Ana quer fazer entrevistas em inglês. Ela praticou três vezes, mas ainda precisa de ajuda para responder a duas de três perguntas. O coach pode sugerir treinar respostas improvisadas na próxima sessão e explicar por que escolheu esse desafio.

## Estado do projeto

**O MVP está em planejamento.** As nove etapas estão em rascunho. A primeira começa com [meta e diagnóstico](.scratch/goalpilot/goalpilot-01-diagnostico/spec.md). A etapa 05 fecha o primeiro ciclo de acompanhamento. As demais cobrem múltiplas metas, feedback sobre amostras, custos e o piloto pago.

O repositório já inclui autenticação, painel, perfil, internacionalização, pagamentos, armazenamento, tarefas de IA em segundo plano e observabilidade. Essas integrações dão suporte ao desenvolvimento do coach. Para contribuir, consulte o [guia de trabalho](AGENTS.md) e a spec da etapa no [índice do MVP](.scratch/README.md#goalpilot-mvp-roadmap).

## What's included

- **Authentication:** email and password, Google OAuth, email verification, password reset, and protected routes with Better Auth.
- **Internationalization:** English and Brazilian Portuguese routes and message catalogs with `next-intl`.
- **Database:** PostgreSQL, Drizzle ORM, versioned migrations, and a separate test database.
- **Billing:** Stripe checkout, subscriptions, customer portal, and webhook handling.
- **Storage:** S3-compatible file storage with a local VersityGW service.
- **Background jobs and AI:** Inngest functions and an integration for long-running AI workflows.
- **Observability:** structured logs and optional OpenTelemetry/Grafana or Sentry instrumentation.
- **Quality:** TypeScript, ESLint, Vitest, Playwright, and a GitHub Actions workflow.

## Requirements

- Node.js 22 and pnpm 12 (the versions used in CI).
- Docker and Docker Compose for the local services and database-backed tests.
- Git. The examples below use a Unix-like shell.

## Start a new project

### 1. Clone the repository

```bash
git clone https://github.com/luis-henrique-carvalho/goalpilot-ai.git
cd goalpilot-ai
pnpm install
```

### 2. Identidade do aplicativo

O projeto já foi configurado com `pnpm app:rename "GoalPilot AI"`. O identificador é `goalpilot-ai` e o banco local é `goalpilot_ai`.

### 3. Configure your environment

```bash
cp .env.example .env
openssl rand -base64 32
```

Put the generated value in `BETTER_AUTH_SECRET` in `.env`. Set `S3_ENDPOINT=http://localhost:9012` to match the default Compose port. The example file uses placeholder credentials for external providers; replace them before using those integrations. Never commit `.env` or production secrets.

### 4. Start the application

```bash
pnpm db:up
pnpm db:migrate
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). The Compose command starts PostgreSQL, the local S3 service, and Inngest. Stop them with `pnpm db:down`; this preserves their volumes.

### 5. Connect your own repository

Create an empty repository on your Git hosting provider, then point your local clone to it:

```bash
git remote remove origin
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git add .
git commit -m "chore: initialize project"
git push -u origin HEAD:main
```

This keeps the boilerplate's existing Git history. If your new repository uses a different default branch, replace `main` in the push command.

## Configuration

[`.env.example`](.env.example) is the starting point for local configuration. Review it and the settings below for each environment.

| Area           | Variables                                                                                                                                       | Purpose                                                              |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Application    | `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_APP_NAME`                                                                                                   | Public URL and optional runtime display-name override.               |
| Database       | `DATABASE_URL`, `TEST_DATABASE_URL`                                                                                                             | Development and test PostgreSQL connections.                         |
| Authentication | `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                                                             | Auth secret and URL; Google credentials are needed for Google OAuth. |
| Billing        | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_PRO_MONTHLY_PRICE_ID`, `STRIPE_PRO_ANNUAL_PRICE_ID` | Stripe keys, webhook signing secret, and subscription prices.        |
| Email          | `RESEND_API_KEY`, `RESEND_FROM_EMAIL`                                                                                                           | Transactional email delivery and sender.                             |
| Storage        | `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_FORCE_PATH_STYLE`                                      | S3-compatible storage connection.                                    |
| Jobs and AI    | `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`, `AI_DEFAULT_PROVIDER`, `AI_DEFAULT_MODEL`                                                           | Inngest credentials and optional AI provider configuration.          |
| Observability  | `OBSERVABILITY_PROVIDER`, `NEXT_PUBLIC_OBSERVABILITY_PROVIDER`, `OTEL_*`, `SENTRY_*`                                                            | Select and configure telemetry providers.                            |

`NEXT_PUBLIC_APP_NAME` changes runtime branding but does not rename static infrastructure. Use `pnpm app:rename` for a new project. Review the generated legal and privacy contact addresses, legal pages, product copy, and metadata before publishing your application.

## Local services

| Service           | Default host port      | Purpose                                             |
| ----------------- | ---------------------- | --------------------------------------------------- |
| PostgreSQL        | `5436`                 | Development database, persisted in a Docker volume. |
| PostgreSQL (test) | `5437`                 | Separate test database with temporary storage.      |
| VersityGW         | `9012` / `9013`        | S3 API / web UI.                                    |
| Inngest           | `8288` / `8289`        | Local development server / connect port.            |
| Grafana LGTM      | `3001`, `4317`, `4318` | Optional Grafana UI and OTLP endpoints.             |

The test suite manages the test Compose service separately. Avoid running database-backed suites from multiple worktrees at the same time because they share port `5437`.

To start the optional local observability stack:

```bash
pnpm obs:up
```

Set `OBSERVABILITY_PROVIDER=otel` and `NEXT_PUBLIC_OBSERVABILITY_PROVIDER=otel` in `.env`, restart the app, and open [Grafana](http://localhost:3001). The provisioned dashboard is **GoalPilot AI Overview**. Use `pnpm obs:down` to stop the stack. The `none` provider is the default; configure the relevant Sentry variables if using the `sentry` provider instead.

## Commands

| Command                                | Description                                                   |
| -------------------------------------- | ------------------------------------------------------------- |
| `pnpm dev`                             | Start the development server.                                 |
| `pnpm build` / `pnpm start`            | Build and run the production application.                     |
| `pnpm lint` / `pnpm typecheck`         | Run ESLint / TypeScript checks.                               |
| `pnpm test` / `pnpm test:watch`        | Run the Vitest suite / watch for changes.                     |
| `pnpm test:coverage`                   | Run tests with coverage.                                      |
| `pnpm test:e2e`                        | Run Playwright end-to-end tests.                              |
| `pnpm db:generate` / `pnpm db:migrate` | Generate / apply Drizzle migrations.                          |
| `pnpm db:push` / `pnpm db:studio`      | Push the schema directly / open Drizzle Studio.               |
| `pnpm db:up` / `pnpm db:down`          | Start / stop the local Compose services.                      |
| `pnpm obs:up` / `pnpm obs:down`        | Start / stop the Compose services with observability enabled. |

Install the Playwright browser before running E2E tests for the first time:

```bash
pnpm exec playwright install chromium
pnpm test:e2e
```

The project's verification script combines checks:

```bash
./.agents/scripts/verify.sh --quick  # checks and tests, without the production build
./.agents/scripts/verify.sh          # checks, tests, and production build
./.agents/scripts/verify.sh --e2e    # also runs Playwright
```

Database-backed tests need Docker access. Playwright starts a production build and a separate test database by default; see [`playwright.config.ts`](playwright.config.ts) and [`docker-compose.test.yml`](docker-compose.test.yml) for overrides.

## Project structure

```text
src/
├── app/                 # App Router pages, layouts, and API routes
├── components/          # Shared components and UI primitives
├── db/                  # Drizzle client and schema
├── features/            # Feature-specific UI, schemas, and server logic
├── i18n/                # Locale routing and message configuration
├── lib/                 # Shared configuration and service integrations
└── test-utils/          # Test setup and database helpers
messages/                # English and Brazilian Portuguese catalogs
drizzle/                 # Versioned database migrations
e2e/                     # Playwright tests
docker/observability/    # Grafana provisioning and dashboards
docs/                    # Architecture decisions and project guidance
```

Features are organized under `src/features/<feature>/`. Server-side data access and actions live alongside the feature, while routes compose the relevant pieces. See [`GLOSSARY.md`](GLOSSARY.md) and [`docs/agents/architecture.md`](docs/agents/architecture.md) for project terminology and boundaries.

## Integrations

- **Stripe:** configure products and price IDs, then forward local webhook events with `stripe listen --forward-to localhost:3000/api/webhooks/stripe` and set the resulting `STRIPE_WEBHOOK_SECRET`.
- **Google OAuth:** configure the client ID, client secret, and the appropriate callback URL for your deployment.
- **Resend:** configure an API key and an approved sender for real email delivery.
- **Inngest:** the local Compose service connects to `/api/inngest`; configure event and signing keys for your deployed environment.
- **S3:** the local service is for development. Set your own endpoint, bucket, and credentials for the target environment.

Before deployment, replace example credentials, set the public and authentication URLs, configure the integrations you use, apply database migrations, and review the legal pages and contact details. The repository does not declare a deployment provider.

## License

No license file is currently included. Contact the repository owner before redistributing or using the code under terms that require an explicit license.
