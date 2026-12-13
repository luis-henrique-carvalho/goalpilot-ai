# 03: Self-Service Account Deletion with Pre-Delete Cleanup

**What to build:** Enable Better Auth's `deleteUser` capability with a server-side `beforeDelete` cleanup seam (designed for cancelling an active Stripe `Subscription` or cleaning up managed user assets safely, aborting deletion if an active external cancellation fails) and build a localized Danger Zone account deletion card with explicit confirmation on `/[locale]/profile` that cascades removal and redirects to sign-in.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Authenticated `User`s can trigger account deletion from a localized Danger Zone card on `/[locale]/profile` only after completing an explicit confirmation dialog
- [x] Better Auth's `beforeDelete` hook runs server-side cleanup before deleting the `User` and aborts deletion cleanly if an active cancellation hook rejects
- [x] Deleting the `User` cascades removal of associated `Session` and `Account` records in PostgreSQL and redirects the browser to `/[locale]/sign-in`
- [x] Integration tests verify `beforeDelete` failure/success behavior against ephemeral Postgres, and Playwright E2E verifies full deletion of a disposable user account
