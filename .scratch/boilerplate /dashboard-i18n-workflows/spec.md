# Spec: Dashboard Localization & Transactional Workflows (Inngest + Resend)

Status: ready-for-agent

## Problem Statement

1. The authenticated dashboard (`src/app/[locale]/(app)/dashboard/page.tsx`) embeds Shadcn demo widgets (`src/components/section-cards.tsx`, `src/components/chart-area-interactive.tsx`, `src/components/data-table.tsx`, and `src/components/data-table-cell-viewer.tsx`) containing hardcoded English strings (`"Total Revenue"`, `"Visitors for the last 6 months"`, column headers, status badges, and buttons), breaking the `pt-BR` localized experience.
2. Inngest (`src/lib/inngest/functions.ts`) and Resend (`src/lib/resend.ts`) are only wired to toy stubs (`processTaskBackgroundJob` with `step.sleep("2s")`, `dailySyncScheduledJob` returning `0`, and raw HTML strings) rather than real, reusable SaaS boilerplate workflows such as localized onboarding welcome emails and clean transactional email templates.

## Solution

Fully localize the dashboard template widgets (`en` and `pt-BR`) while keeping them cleanly structured as reusable boilerplate demo UI (paired with the real user session & plan card), and wire Inngest + Resend into genuine boilerplate transactional workflows: a localized welcome `BackgroundJob` triggered automatically when a `User` completes email verification or first-time Google OAuth sign-up, backed by clean HTML/text email builders and safe non-production console fallback.

## User Stories

1. As a Brazilian Portuguese (`pt-BR`) or English (`en`) user viewing `/[locale]/dashboard`, I want all dashboard KPI cards, chart labels, table headers, pagination, filters, and drawers to render in my active `Locale`, so that there are no mixed-language strings in the UI.
2. As a newly verified `User` (via email verification link or first-time Google OAuth sign-in), I want to receive a localized welcome email asynchronously without slowing down the auth redirect, so that onboarding feels reliable and responsive.
3. As a developer cloning this boilerplate, I want reusable Resend email helper templates (using `RESEND_FROM_EMAIL` and safe dev/test console fallback) and durable Inngest functions with typed event payloads, so that adding new transactional emails or scheduled maintenance jobs takes minutes.

## Implementation Decisions

- **Dashboard Widget Localization (`messages/{en,pt-BR}/dashboard.json`)**:
  - Extract all hardcoded UI labels, metric descriptions, chart range selectors/axis titles, table column headers, filter tabs, row actions, and drawer fields from `section-cards.tsx`, `chart-area-interactive.tsx`, `data-table.tsx`, `data-table-toolbar.tsx`, `data-table-pagination.tsx`, `data-table-row.tsx`, and `data-table-cell-viewer.tsx` into `Dashboard.*` translation keys across `messages/en/dashboard.json` and `messages/pt-BR/dashboard.json`.
  - Keep `dashboard-data.json` as localized/neutral demo boilerplate data (no domain-specific database tables added), formatted with locale-aware dates/numbers via `useFormatter()` / `Intl` where appropriate.
- **Reusable Transactional Email Layer (`src/lib/email/`)**:
  - Centralize `getEmailSender()` (`process.env.RESEND_FROM_EMAIL` with fallback), `isLiveEmailEnabled()`, and a shared HTML/text layout wrapper (reusing the clean structure from `src/features/auth/server/auth-emails.server.ts`).
  - Provide localized templates for `welcome` (and optional billing lifecycle notices consumed by `stripe-billing` if desired) in `en` and `pt-BR`, falling back to server console logging when `RESEND_API_KEY` is missing/placeholder in non-production.
- **Inngest Event Contracts & Onboarding Hook (`src/lib/inngest/`)**:
  - Define typed Inngest events (`app/user.welcome`, `app/task.process`, and scheduled `daily-maintenance-job` cron skeleton).
  - Trigger `app/user.welcome` from Better Auth lifecycle hooks (`emailVerification.afterEmailVerification` and `databaseHooks.user.create.after` when `emailVerified === true` for OAuth sign-ups), passing `{ userId, email, name, locale }` with best-effort error handling so auth never fails if the Inngest dev server is offline locally.
  - Keep `processTaskBackgroundJob` clean and typed as the generic background-task template behind authenticated `/api/inngest/trigger` (hardened in `account-security`).

## Testing Decisions

- **i18n Parity (`Vitest` `node`)**: `src/i18n/routing.test.ts` continues to enforce 100% key parity between `messages/en/` and `messages/pt-BR/` namespaces.
- **Email & Inngest Unit/Integration (`Vitest` `node`)**: Test localized welcome email rendering (`en` vs `pt-BR`), console fallback when `RESEND_API_KEY` is placeholder, and Inngest `sendWelcomeEmailJob` step execution with mocked Resend transport.
- **Auth Hook Integration (`postgres-test`)**: Verify verification / OAuth user creation dispatches `app/user.welcome` (mocking `inngest.send`) without blocking auth completion even if `inngest.send` rejects.
- **UI & E2E (`Testing Library` + `Playwright`)**: Verify `/pt-BR/dashboard` renders zero untranslated English widget labels (`"Total Revenue"`, `"Visitors for the last 6 months"`, etc.) and preserves desktop/mobile layout with zero horizontal overflow.

## Out of Scope

- Replacing demo chart/table metrics with product-specific database models.
- Heavy React Email build pipelines (`@react-email/components`) unless needed later — clean, zero-dependency typed HTML/text templates keep the boilerplate fast.
- Marketing newsletters or broadcast audience sync.
