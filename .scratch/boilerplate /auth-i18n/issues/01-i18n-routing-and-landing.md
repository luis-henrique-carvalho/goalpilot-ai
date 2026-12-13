# 01: Internationalization Routing, Locale Switcher, and Localized Landing Page

**What to build:** Configure `next-intl` with `en` (default fallback) and `pt-BR` URL prefixes (`/en/...` and `/pt-BR/...`), automatic browser/cookie locale detection via Next.js 16 `proxy.ts`, localized root layout (`html[lang]`, `NextIntlClientProvider`, `TooltipProvider`, Shadcn `Toaster`), a shared Shadcn language switcher component, and full English + Brazilian Portuguese message catalogs powering the landing page and navigation links.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Visiting `/` redirects to `/en` or `/pt-BR` according to `NEXT_LOCALE` / `Accept-Language` (defaulting to `/en`), while `/api/*` and Next internals bypass locale rewriting
- [x] `messages/en.json` and `messages/pt-BR.json` contain matching keys for Common, Landing, Auth, and Dashboard namespaces
- [x] Switching languages via the Shadcn language switcher preserves the current route while updating the URL locale prefix and rendered copy
- [x] Landing page keeps existing E2E hero heading and zero horizontal overflow on desktop (`1440x900`) and mobile (`390x844`)
- [x] TypeScript typecheck, ESLint, Shadcn compliance check, and `next build` pass
