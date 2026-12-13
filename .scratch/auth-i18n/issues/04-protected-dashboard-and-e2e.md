# 04: Protected Dashboard Shell, Proxy Guard, and End-to-End Verification

**What to build:** Add optimistic Better Auth session-cookie protection for `/[locale]/dashboard` inside Next.js 16 `src/proxy.ts` alongside `next-intl` routing, implement the localized authenticated dashboard view under `(app)/dashboard` backed by server DAL `requireAuthenticatedSession` (showing user identity, verification status badge, language switcher, and sign-out), and cover the full authentication + i18n journeys with Playwright E2E tests.

**Blocked by:** 01-i18n-routing-and-landing, 02-better-auth-backend-and-emails, 03-auth-pages-shadcn-blocks

**Status:** done

- [x] Unauthenticated requests to `/en/dashboard` or `/pt-BR/dashboard` redirect to `/[locale]/sign-in?callbackUrl=...` in `proxy.ts`, and `(app)/dashboard` enforces true session verification on the server via `requireAuthenticatedSession`
- [x] Authenticated dashboard renders user name/email, verification status Shadcn `Badge`, `LocaleSwitcher`, and working sign-out control in both `en` and `pt-BR`
- [x] Playwright E2E tests verify locale routing & switcher (`en` <-> `pt-BR`), protected dashboard redirect, full email sign-up -> verification token -> verification -> dashboard -> sign-out -> sign-in -> forgot/reset password flow, and zero horizontal overflow on desktop & mobile
- [x] Full verification pipeline `./.agents/scripts/verify.sh --e2e` passes cleanly with zero errors
