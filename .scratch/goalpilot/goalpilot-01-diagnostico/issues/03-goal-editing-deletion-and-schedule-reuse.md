# 03: Dashboard Goal Editing, Deletion & Shared Study Schedule Reuse

**What to build:** Allow active subscribers on the dashboard to edit basic fields of a saved **Learning Goal** (target date, shared Monday–Sunday **Study Schedule** availability, and timezone) with feasibility re-validation or delete a goal with confirmation, and automatically pre-populate the **User**'s existing **Study Schedule** when opening the **Diagnostic** route to create a second or subsequent **Learning Goal**, while keeping non-subscribers read-only and enforcing strict cross-user isolation.

**Blocked by:** 01: Learning Goal & Study Schedule Creation + Dashboard Persistence

**Status:** ready-for-agent

- [ ] Active subscribers can edit a saved **Learning Goal**'s target date and shared **Study Schedule** (Monday–Sunday minutes and timezone) from the dashboard with feasibility warnings preserved
- [ ] Active subscribers can delete a saved **Learning Goal** from the dashboard with confirmation, updating the dashboard list without removing their shared **Study Schedule** when other goals remain (or keeping the schedule reusable)
- [ ] Opening the goal-creation **Diagnostic** route when a **User** already has a **Study Schedule** pre-populates their weekly minutes and timezone automatically
- [ ] Server Actions and DAL queries enforce ownership by authenticated user ID (preventing IDOR reads/updates/deletes across accounts) and require `hasActiveProSubscription` (`403` for non-subscribers)
- [ ] Non-subscribers viewing previously created **Learning Goals** on the dashboard see read-only cards with edit/delete mutations disabled or gated to billing
- [ ] Postgres integration tests verify goal update, goal deletion, shared **Study Schedule** prefill/upsert, subscription gating, and cross-user isolation, and UI tests cover edit/delete flows and read-only rendering
