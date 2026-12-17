# 0004: Complete Skeleton with JIT Challenges and Locked Execution

GoalPilot AI previously generated **Milestones** through the target date while generating detailed **Challenges** only for the current week, and supported continuous post-activation manual editing, version cloning, and **Coach** re-adaptation. That left future **Milestones** looking sparse compared to structured curricula and introduced high UI/state complexity around draft cloning and immutable active versions.

We replace that model with a two-tier **Learning Roadmap** lifecycle inspired by Freelingo:

1. **Full journey skeleton upfront + Just-in-Time (JIT) session enrichment:** On generation, the planner produces all **Milestones** plus the complete scheduled outline of **Challenges** through the target date (pre-hydrating the opening sessions so Day 1 is immediate), ending with a final goal proof tied to `successCriterion`. Deep pedagogical content for future **Challenges** is generated on demand when the **User** reaches or opens them, keeping token cost proportional to actual progress while giving complete journey visibility from Day 1.
2. **Pre-confirmation Coach only, locked execution after confirmation:** The **Coach** can refine a **Roadmap Preview** prior to activation, and once the **User** confirms, the **Learning Roadmap** locks into linear execution (`progress_day_index`, prerequisite unlocking, collapsible pending sessions, and direct session completion) with no manual node editing, version cloning, or mid-journey roadmap mutation.
3. **Consolidated navigation and 3-step goal intake:** Navigation consolidates into **Hoje** (`/dashboard`) and **Metas e Roteiros** (`/goals`, rendering the active goal's roadmap directly with a goal switcher, `+ Nova meta` 3-step wizard, and shared **Study Schedule** drawer), removing the redundant standalone `/goals/new` sidebar route.

## Considered Options

- **Keep current-week-only challenges + post-activation cloning/editing (ADR 0003 baseline):** Preserves runtime flexibility, but degrades perceived completeness of future **Milestones** and burdens the UI with graph editors, version tabs, and auto-cloning conflicts.
- **Generate full deep content for every future session upfront:** Gives Day-1 completeness, but multiplies LLM latency and wastes tokens on sessions that may take months to reach.
- **Full skeleton upfront + JIT deep content + locked post-confirmation execution:** Delivers complete Day-1 visibility and linear progression at low token/latency cost while eliminating post-activation editing and versioning complexity.

## Consequences

- `learning_roadmap_proposal` tracks linear progress (`progress_day_index`, `final_proof_taken`, `final_proof_score`) and drops `parent_proposal_id`; `learning_roadmap_challenge` distinguishes scheduled outline fields (`week_number`, `day_number`, `modality`, `focus_summary`) from lazy deep content (`jit_generated`, `completed`, `completed_note`); `learning_roadmap_mastered_topic` is removed.
- Post-activation copy (`copyActiveRoadmapForUser`), manual proposal editing (`saveRoadmapProposalForUser`), and manual mastered-topic toggles are retired; `/api/goals/[goalId]/roadmap/coach` accepts only pre-confirmation previews (`status = 'completed'`).
- Re-introducing mid-journey replanning in a later stage will require an explicit new ADR rather than restoring silent draft cloning.
