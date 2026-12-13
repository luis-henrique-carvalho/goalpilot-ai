# 03: Shadcn Auth Blocks with React Hook Form & Field Validation

**What to build:** Build localized authentication views (`sign-in`, `sign-up`, `forgot-password`, `reset-password`, `verify-email`) inside the `(auth)` route group using official `@shadcn/login-03` and `@shadcn/signup-03` card-on-muted-background composition plus consistent sister cards, powered by `react-hook-form`, `zodResolver`, and `<Controller>` wrapping Shadcn `<Field>` / `<FieldGroup>` / `<FieldLabel>` / `<FieldError>` (`ui.shadcn.com/docs/forms/react-hook-form`), native `authClient` calls (`signIn.email`, `signIn.social` for Google, `signUp.email`, `requestPasswordReset`, `resetPassword`, `sendVerificationEmail`), localized Better Auth error handling, and inline resend-verification UX when `EMAIL_NOT_VERIFIED` occurs.

**Blocked by:** 01-i18n-routing-and-landing, 02-better-auth-backend-and-emails

**Status:** done

- [x] All five localized auth routes (`/[locale]/sign-in`, `/[locale]/sign-up`, `/[locale]/forgot-password`, `/[locale]/reset-password`, `/[locale]/verify-email`) render in `en` and `pt-BR` with Shadcn `login-03`/`signup-03` visual consistency and language switcher
- [x] Every form uses `react-hook-form` + `zodResolver` + `<Controller>` with Shadcn `<Field data-invalid={fieldState.invalid}>`, `<FieldLabel>`, `<Input aria-invalid={fieldState.invalid}>`, and `<FieldError errors={[fieldState.error]} />`
- [x] Sign-in & sign-up include native Google OAuth login (`authClient.signIn.social({ provider: "google" })`) and localized Better Auth error mapping
- [x] Unverified sign-in displays `EMAIL_NOT_VERIFIED` feedback and allows resending verification email (`authClient.sendVerificationEmail`) or navigating to `/[locale]/verify-email`
- [x] Authenticated users visiting `(auth)` routes are redirected to `/[locale]/dashboard` via server DAL check
- [x] Vitest UI tests (`.test.tsx`) verify client validation errors, Google/email submissions, `EMAIL_NOT_VERIFIED` resend flow, and reset-password token handling; Shadcn compliance, ESLint (`react/no-multi-comp`), and typecheck pass
