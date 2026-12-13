# 02: Native Better Auth Backend, Drizzle Schema, Google OAuth, and Localized Emails

**What to build:** Replace the starter `users`/`posts` boilerplate tables with Better Auth's canonical PostgreSQL schema (`user`, `session`, `account`, `verification` + Drizzle relations), wire `betterAuth` with Drizzle adapter, `emailAndPassword` (`requireEmailVerification: true`, `revokeSessionsOnPasswordReset: true`, `sendResetPassword`), `emailVerification` (`sendOnSignUp`, `sendOnSignIn`, `autoSignInAfterVerification`), `socialProviders.google` with trusted account linking, `nextCookies()`, localized Resend email delivery (with safe non-production console fallback when `RESEND_API_KEY` is placeholder/missing), shared Zod validation schemas + Better Auth error-code mapping, server DAL session queries (`React.cache`), and server sign-out action.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Drizzle schema defines `user`, `session`, `account`, and `verification` tables and passes `drizzle-kit push` + DB integration tests against ephemeral Postgres
- [x] `auth.api` sign-up creates unverified user, triggers localized verification email callback (`en` / `pt-BR`), blocks unverified sign-in with `EMAIL_NOT_VERIFIED`, and unlocks sign-in after verification token consumption
- [x] `auth.api` password reset triggers localized reset email callback (`en` / `pt-BR`), updates password with valid token, allows sign-in with the new password, and revokes prior sessions
- [x] `auth` configures Google OAuth via env vars (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`) with trusted account linking and `nextCookies()` plugin without failing initialization when optional env vars are empty
- [x] `auth.schemas.ts` validates sign-in, sign-up (password confirmation), forgot-password, reset-password, and resend-verification inputs and maps Better Auth error codes cleanly
- [x] Vitest unit + Postgres integration tests pass with high confidence and no ESLint/TypeScript errors
