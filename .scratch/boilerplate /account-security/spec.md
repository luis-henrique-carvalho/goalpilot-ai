# Spec: Account Security, API Hardening & Healthcheck

Status: ready-for-agent

## Problem Statement

While basic sign-up/sign-in and profile details/password editing are implemented, the boilerplate still leaves critical security and self-service account gaps:
1. `POST /api/emails/send` and `POST /api/inngest/trigger` have no authentication guard, exposing an open Resend email relay and unauthenticated background job trigger.
2. `POST /api/emails/send` hardcodes `from: "Acme <onboarding@resend.dev>"` instead of `process.env.RESEND_FROM_EMAIL`.
3. There is no `GET /api/health` endpoint for container orchestrators or uptime probes to verify application and PostgreSQL readiness.
4. `/[locale]/profile` lacks standard boilerplate self-service security controls: active session management (list and revoke other sessions), connected OAuth account management (view/link/unlink Google), and account deletion.

## Solution

Harden the existing utility API routes behind authenticated server session checks, introduce a lightweight `GET /api/health` endpoint probing PostgreSQL (and optional S3 readiness when configured), and complete `/[locale]/profile` using Better Auth's native session, account-linking, and user deletion APIs — including a clean pre-deletion hook/integration point to cancel any active Stripe `Subscription` before deleting the `User` record.

## User Stories

1. As an authenticated user on `/[locale]/profile`, I want to view my active sessions (current vs other devices/browsers) and revoke individual or all other sessions, so that I can secure my account if I forgot to sign out elsewhere.
2. As an authenticated user on `/[locale]/profile`, I want to see which authentication accounts (email/password credential and Google OAuth) are linked to my `User` and link or unlink Google safely (preventing lock-out if no fallback credential exists), so that I control my sign-in methods.
3. As an authenticated user on `/[locale]/profile`, I want to permanently delete my account after an explicit confirmation step, cancelling any active Stripe `Subscription` first so I am not billed after deletion, so that my data and billing lifecycle terminate cleanly.
4. As a platform operator, I want `POST /api/emails/send` and `POST /api/inngest/trigger` to reject unauthenticated callers with HTTP `401` and `GET /api/health` to verify PostgreSQL connectivity, so that the boilerplate is safe and observable in production.

## Implementation Decisions

- **API Route Hardening**:
  - Protect `POST /api/emails/send` (`src/app/api/emails/send/route.ts`) and `POST /api/inngest/trigger` (`src/app/api/inngest/trigger/route.ts`) by requiring a valid Better Auth session via `getServerSession()` (returning `401` JSON when unauthenticated) and validating request payloads with Zod.
  - Update `POST /api/emails/send` to use `process.env.RESEND_FROM_EMAIL` (with safe fallback) instead of the hardcoded `"Acme <onboarding@resend.dev>"` sender.
- **Healthcheck Endpoint (`GET /api/health`)**:
  - Add `src/app/api/health/route.ts` executing a lightweight PostgreSQL query (`SELECT 1` via Drizzle `db.execute`) and returning `200` `{ status: "ok", checks: { database: "ok" } }` or `503` `{ status: "error", ... }` on failure. (Keep extensible so `s3-storage` can optionally report storage health when S3 env vars are configured.)
- **Better Auth User Deletion & Pre-Deletion Subscription Cleanup**:
  - Enable `user.deleteUser: { enabled: true, beforeDelete: async (user) => ... }` in `src/lib/auth.ts` (`createAuth`).
  - Provide a server helper/hook boundary in `beforeDelete` that cancels any active Stripe `Subscription` for that `user.id` (no-op when billing is not configured or the user has no active subscription, and aborting deletion with a clear error if active cancellation fails so the user is never orphaned in Stripe).
- **Profile Security UI (`src/features/profile/`)**:
  - Add `ActiveSessionsCard` (`listSessions`, `revokeSession`, `revokeOtherSessions` via `authClient` / Better Auth APIs).
  - Add `ConnectedAccountsCard` (`listAccounts`, `linkSocial`, `unlinkAccount` via `authClient`, guarding against unlinking the sole authentication method).
  - Add `DeleteAccountCard` (Danger Zone with confirmation dialog/input via Shadcn `AlertDialog` + `Field` + `toast` feedback, signing out and redirecting to `/[locale]/sign-in` on success).
  - Keep all copy localized in `messages/{en,pt-BR}/profile.json` and strictly follow `docs/agents/architecture.md` (no `*.server*` or Drizzle imports in Client Components).

## Testing Decisions

- **API Route Integration (`Vitest` `node`)**: Verify `POST /api/emails/send` and `POST /api/inngest/trigger` return `401` without session and `200` with valid mocked/test session; verify `GET /api/health` returns `200` against `postgres-test` and `503` when DB check rejects.
- **Auth & Deletion Integration (`postgres-test`)**: Test `beforeDelete` cancellation guard (blocks deletion when Stripe cancellation fails; cascades cleanly when no active subscription or cancellation succeeds) and session/account queries.
- **Client UI (`jsdom` + Testing Library)**: Test `ActiveSessionsCard`, `ConnectedAccountsCard`, and `DeleteAccountCard` validation, disabled guards, and confirmation flows.
- **End-to-End (`Playwright`)**: Verify authenticated user can view sessions/accounts and delete a disposable test account from `/[locale]/profile`, redirecting to sign-in and invalidating the session.

## Out of Scope

- Role-based access control (RBAC), multi-tenant organizations, or admin impersonation.
- Rate limiting infrastructure (Redis/Upstash).
- Email address change verification flow (can be added per-project later).
- Product-specific business rules.
