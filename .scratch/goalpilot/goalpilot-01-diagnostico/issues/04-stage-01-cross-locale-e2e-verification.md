# 04: Stage 01 Cross-Locale Playwright E2E Verification

**What to build:** Verify the complete Stage 01 user journeys end-to-end in real browsers across both `pt-BR` and `en` locales using Playwright against ephemeral test infrastructure: active subscriber navigating from the dashboard/sidebar to the **Diagnostic** route, completing a **Learning Goal** with AI guidance (stubbed at the AI boundary) and via manual fallback, handling an infeasible target date warning, persisting a `"Pending"` **Baseline** and Monday–Sunday **Study Schedule**, verifying dashboard display, editing and deleting a goal, reusing the **Study Schedule** for a second goal, confirming unsubscribed billing CTA / read-only behavior, and verifying cross-user isolation.

**Blocked by:** 02: Guided AI Coach Diagnostic Conversation & Live Summary Sync, 03: Dashboard Goal Editing, Deletion & Shared Study Schedule Reuse

**Status:** ready-for-agent

- [ ] Playwright E2E tests pass in both `pt-BR` and `en` covering desktop and mobile viewports
- [ ] Active subscriber journey verifies AI-assisted **Diagnostic** completion, infeasible deadline warning/adjustment, `"Pending"` **Baseline** persistence, and dashboard display of target date and first **Challenge**
- [ ] Manual fallback journey verifies completing and saving a **Learning Goal** when the **Diagnostic** AI endpoint fails
- [ ] Dashboard management journey verifies editing target date/schedule, deleting a goal, and pre-filling the shared **Study Schedule** on a second goal
- [ ] Access control journey verifies unauthenticated redirect, unsubscribed user seeing `/billing` CTA + read-only saved goals, and cross-user isolation
- [ ] Full repository verification pipeline (`./.agents/scripts/verify.sh --e2e`) passes cleanly
