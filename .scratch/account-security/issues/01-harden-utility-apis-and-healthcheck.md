# 01: Harden Utility APIs & Database Healthcheck

**What to build:** Require a valid authenticated `Session` on the existing email-send and Inngest-trigger utility API routes, validate request bodies with Zod, replace the hardcoded email sender with the configured `RESEND_FROM_EMAIL` address, and add a `GET /api/health` endpoint that probes live PostgreSQL connectivity (`200` when healthy, `503` when unavailable).

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Unauthenticated requests to `/api/emails/send` and `/api/inngest/trigger` return HTTP `401`
- [x] Malformed payloads to both utility routes return HTTP `400` via Zod validation
- [x] Email delivery uses the configured `RESEND_FROM_EMAIL` sender (with safe fallback) instead of a hardcoded sender string
- [x] `GET /api/health` verifies PostgreSQL connectivity against ephemeral Postgres and returns HTTP `200` when reachable or HTTP `503` when the database check fails
- [x] Vitest unit/integration tests, ESLint, and TypeScript typecheck pass
