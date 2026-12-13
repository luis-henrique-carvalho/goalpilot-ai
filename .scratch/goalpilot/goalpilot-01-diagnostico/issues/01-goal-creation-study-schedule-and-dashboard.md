# 01: Learning Goal & Study Schedule Creation + Dashboard Persistence

**What to build:** Deliver the end-to-end vertical slice for creating and viewing a **Learning Goal** with its shared **Study Schedule**: persist **Study Schedule** (unique per **User**, storing Monday–Sunday minutes and IANA timezone), **Learning Goal** (desired outcome, future target date, optional current level, success criterion, optional target value, optional **Baseline** with explicit `"Pending"` state, and agreed first **Challenge**), and minimal free-text-free analytics events (`diagnostic_completed`) in PostgreSQL; enforce `hasActiveProSubscription` on creation (`403` when inactive, upgrade CTA in UI, read-only dashboard access for existing goals) and workload feasibility warnings when a target date conflicts with weekly minutes; expose the protected goal-creation route (with the editable summary card and sidebar/dashboard navigation) redirecting upon confirmation to the localized dashboard (`pt-BR` and `en`) showing saved goals.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] PostgreSQL schema defines user-owned **Study Schedule** (unique per **User**, Monday–Sunday minutes, IANA timezone), **Learning Goal**, and free-text-free **Learning Analytics Event** tables with cascading deletes and a Drizzle migration
- [ ] Confirmation executes transactionally (upserts **Study Schedule**, inserts **Learning Goal**, inserts `diagnostic_completed` analytics event) and redirects to the dashboard
- [ ] Server-side validation requires outcome, valid future target date, positive weekly **Study Schedule** minutes, and timezone, while allowing current level, numeric target, and **Baseline** to remain omitted/`"Pending"`
- [ ] Workload feasibility check surfaces clear warnings and adjustment options (extend target date or narrow scope) before confirmation when the timeline conflicts with weekly availability
- [ ] Active **Subscription** gate (`hasActiveProSubscription`) blocks goal creation with `403` on the server and displays a billing upgrade CTA on the goal-creation route and dashboard for non-subscribers, while keeping previously saved goals readable
- [ ] Dedicated i18n namespace provides complete `pt-BR` and `en` translations, passing the repository's i18n parity checks
- [ ] Unit tests cover schemas and feasibility calculations, Postgres integration tests verify transactional creation, `"Pending"` **Baseline** state, subscription gating, and cross-user isolation, and component tests verify the manual summary card and unsubscribed CTA state
