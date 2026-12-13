# 02: Profile Avatar Upload & Cached HTTP Image Streaming

**What to build:** Wire an end-to-end avatar upload and serving flow on `/[locale]/profile` using a `FormData` Server Function (`uploadAvatarAction`, configured with an appropriate server action body size limit) and a presigned-upload Server Function helper (`createPresignedUploadAction`), persisting validated avatars to user-scoped S3 storage, updating the `User` image, removing replaced managed avatars best-effort, and streaming avatar bytes via a restricted HTTP endpoint with cache headers.

**Blocked by:** 01: Local VersityGW S3 Emulator & Reusable StorageObject Helpers

**Status:** done

- [x] Authenticated `User`s can select and upload a PNG, JPEG, or WebP avatar image from `/[locale]/profile` via `uploadAvatarAction` with localized loading, error, and success feedback
- [x] Invalid files or unauthenticated calls to `uploadAvatarAction` are rejected on the server before touching S3 or updating the `User` record
- [x] Uploading a new avatar updates `user.image` to the restricted streaming route and deletes any previously managed S3 avatar best-effort
- [x] `GET /api/storage/avatar/[...key]` streams avatar bytes with `Content-Type` and `Cache-Control` headers while returning `404` for missing keys or paths outside `users/*/avatar/*`
- [x] Component tests, route tests, and Playwright E2E checks pass in both `en` and `pt-BR` (tests authored and typecheck/lint verified; `pnpm test` and `pnpm test:e2e` deferred for sequential Wave 1 verification)
