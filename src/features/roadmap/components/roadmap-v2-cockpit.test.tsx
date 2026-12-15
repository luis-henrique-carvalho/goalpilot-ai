import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import enGoals from "../../../../messages/en/goals.json";
import ptBrGoals from "../../../../messages/pt-BR/goals.json";
import type {
  DiagnosticBrief,
  StudyScheduleDTO,
} from "@/features/goals/goals.schemas";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";

class TestResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", TestResizeObserver);

function setViewportWidth(width: number) {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  });
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: width < 768,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
}

const generate = vi.fn();
const approve = vi.fn();
const copy = vi.fn();
const save = vi.fn();
const mastery = vi.fn();
const refresh = vi.fn();
vi.mock("@/features/roadmap/server/roadmap.actions", () => ({
  generateRoadmapAction: (...args: unknown[]) => generate(...args),
  approveRoadmapAction: (...args: unknown[]) => approve(...args),
  copyActiveRoadmapAction: (...args: unknown[]) => copy(...args),
  saveRoadmapProposalAction: (...args: unknown[]) => save(...args),
  setMasteredTopicAction: (...args: unknown[]) => mastery(...args),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  useRouter: () => ({ refresh }),
}));

import { buildRoadmapGraph } from "./roadmap-map-graph";
import { RoadmapWorkspace } from "./roadmap-workspace";

const schedule: StudyScheduleDTO = {
  id: "schedule-1",
  userId: "user-1",
  timezone: "America/Sao_Paulo",
  mondayMinutes: 60,
  tuesdayMinutes: 45,
  wednesdayMinutes: 60,
  thursdayMinutes: 0,
  fridayMinutes: 60,
  saturdayMinutes: 0,
  sundayMinutes: 0,
  weeklyMinutes: 225,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const diagnosticContext: DiagnosticBrief = {
  toolsOrStack: ["TypeScript", "Drizzle ORM"],
  blockers: ["Writing transactional SQL updates"],
  studyPreferences: ["Short hands-on drills"],
  constraints: ["Weeknights only"],
  notes: "Prefers concrete debugging exercises.",
};

const v2Proposal: RoadmapProposalDTO = {
  id: "proposal-v2",
  goalId: "goal-1",
  status: "completed",
  isActive: false,
  weekStart: "2026-12-07",
  timezone: "America/Sao_Paulo",
  pedagogicalSummary:
    "Sequence schema design before query optimization using short daily drills.",
  milestones: [
    {
      id: "m1",
      title: "Relational schema & transactions",
      description: "Design normalized tables with Drizzle",
      whyThisPhaseNow: "Foundations must come before query tuning.",
      targetDate: "2027-02-01",
      durationWeeks: 2,
      estimatedHours: 10,
      competencyGoal: "Model normalized tables and atomic transactions.",
      exitProof: "Pass an integration suite for concurrent bookings.",
      exitCriteria: [
        "All foreign keys enforce cascading deletes",
        "Transaction rollback prevents partial writes",
      ],
      subSkills: [
        {
          topic: "Transaction locks",
          whatYouWillMaster: "Select rows FOR UPDATE inside transactions.",
          commonMistake: "Running read-modify-write outside a transaction.",
        },
      ],
      topics: ["Transaction locks", "Foreign keys"],
    },
    {
      id: "m2",
      title: "Query performance & indexing",
      description: "Analyze and tune PostgreSQL query plans",
      targetDate: "2027-04-01",
      durationWeeks: 2,
      estimatedHours: 12,
      topics: ["EXPLAIN ANALYZE"],
      prerequisiteMilestoneIds: ["m1"],
    },
  ],
  challenges: [
    {
      id: "c1",
      milestoneId: "m1",
      title: "Baseline transactional drill",
      date: "2026-12-07",
      durationMinutes: 45,
      instructions: "Implement an atomic balance transfer.",
      completionCriterion: "Transfer passes concurrent test.",
      isReferenceChallenge: true,
      whyItMatters: "Establishes your current transactional SQL baseline.",
      conceptBriefing: {
        summary: "Transactions group reads and writes into one atomic unit.",
        mentalModel: "BEGIN -> SELECT FOR UPDATE -> UPDATE -> COMMIT",
        keyTakeaways: ["Always lock parent rows in consistent order"],
      },
      commonPitfalls: [
        {
          pitfall: "Checking balance before opening transaction",
          howToAvoid: "Read and lock inside db.transaction().",
        },
      ],
      steps: [
        {
          title: "Lock source account",
          minutes: 15,
          instructions: "Select the row with FOR UPDATE.",
          starterPromptOrCode: "await tx.select().from(account).for('update')",
          checkpoint: "Row lock appears in query log",
        },
        {
          title: "Verify rollback on insufficient funds",
          minutes: 30,
          instructions: "Throw when balance is negative.",
          checkpoint: "Integration test confirms zero partial writes",
        },
      ],
      deliverable: {
        artifact: "transferFunds() helper with rollback test",
        constraints: ["No raw SQL string interpolation"],
      },
      hint: "Order account IDs before locking to prevent deadlocks.",
      workedExample: {
        title: "Seat reservation lock",
        scenario: "Prevent two users from booking the last seat.",
        annotatedExample: "SELECT * FROM seat WHERE id = $1 FOR UPDATE;",
        explanation: "Second transaction waits until first commits.",
      },
      selfCheckRubric: [
        {
          criterion: "Atomicity under concurrency",
          doneWell: "Both accounts update or neither updates",
          doneShallow: "Balance checked in JS before transaction",
        },
      ],
      resources: [
        {
          title: "PostgreSQL Explicit Locking",
          url: "https://www.postgresql.org/docs/current/explicit-locking.html",
          verifiedByWebSearch: true,
          searchQuery: "postgresql select for update documentation",
          focusSection: "Section 13.3.2 Row-level Locks",
          whyReadThis: "Clarifies FOR UPDATE behavior under concurrency.",
        },
      ],
    },
    {
      id: "c2",
      milestoneId: "m1",
      title: "Index design mini-lab",
      date: "2026-12-09",
      durationMinutes: 30,
      instructions: "Add a composite index.",
      completionCriterion: "Index scan replaces seq scan.",
    },
  ],
};

function renderWorkspace(
  props: Partial<React.ComponentProps<typeof RoadmapWorkspace>> = {},
  locale: "en" | "pt-BR" = "en",
) {
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={{ Goals: locale === "en" ? enGoals : ptBrGoals }}
    >
      <RoadmapWorkspace
        goalId="goal-1"
        goalTitle="Master PostgreSQL with Drizzle"
        goalTargetDate="2027-06-30"
        diagnosticContext={diagnosticContext}
        locale={locale}
        proposal={v2Proposal}
        schedule={schedule}
        localToday="2026-12-07"
        isPro
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

describe("Roadmap v2 Cockpit & Focused Study View", () => {
  beforeEach(() => {
    setViewportWidth(1280);
    localStorage.setItem("goalpilot.roadmap.view", "list");
    generate.mockReset();
    approve.mockReset();
    copy.mockReset();
    save.mockReset();
    mastery.mockReset();
    refresh.mockReset();
  });

  it("builds dashed prerequisite edges and v2 metadata in the React Flow graph", () => {
    const graph = buildRoadmapGraph({
      milestones: v2Proposal.milestones,
      challenges: v2Proposal.challenges,
      expanded: ["m1"],
      goalTitle: "Master PostgreSQL",
      goalTargetDate: "2027-06-30",
      locale: "en",
      selectedNode: null,
      labels: {
        goalBadge: "Goal",
        milestoneNumberLabel: (n) => `Milestone ${n}`,
        estimatedHoursLabel: (h) => `~${h}h`,
        topicsCountLabel: (c) => `${c} topics`,
        challengesCountLabel: (c) => `${c} challenges`,
        expandLabel: "Show challenges",
        collapseLabel: "Hide challenges",
        expandForLabel: (t) => `Show challenges for ${t}`,
        collapseForLabel: (t) => `Hide challenges for ${t}`,
        noChallengesLabel: "None",
        durationLabel: (m) => `${m} min`,
        viewDetailsLabel: (t) => `View details: ${t}`,
        referenceBadgeLabel: "Reference",
        stepsCountLabel: (c) => `${c} steps`,
        resourcesCountLabel: (c) => `${c} sources`,
      },
      onToggleExpand: () => {},
    });

    const prereqEdge = graph.edges.find((e) => e.id === "edge-prereq-m1-m2");
    expect(prereqEdge).toBeDefined();
    expect(prereqEdge?.source).toBe("milestone-m1");
    expect(prereqEdge?.target).toBe("milestone-m2");
    expect(prereqEdge?.style?.strokeDasharray).toBe("5 4");

    const m1Node = graph.nodes.find((n) => n.id === "milestone-m1");
    expect(m1Node?.data).toMatchObject({ estimatedHoursLabel: "~10h" });

    const c1Node = graph.nodes.find((n) => n.id === "challenge-c1");
    expect(c1Node?.data).toMatchObject({
      isReferenceChallenge: true,
      referenceBadgeLabel: "Reference",
      metaSummary: "2 steps · 1 sources",
    });
  });

  it("displays DiagnosticBrief and pedagogicalSummary in the Cockpit sidebar", () => {
    renderWorkspace();
    const sidebar = screen.getByRole("complementary", {
      name: "This week’s load",
    });
    expect(within(sidebar).getByText("Learning strategy")).toBeTruthy();
    expect(
      within(sidebar).getByText(
        "Sequence schema design before query optimization using short daily drills.",
      ),
    ).toBeTruthy();
    expect(within(sidebar).getByText("Diagnostic brief")).toBeTruthy();
    expect(within(sidebar).getByText("TypeScript")).toBeTruthy();
    expect(within(sidebar).getByText("Drizzle ORM")).toBeTruthy();

    fireEvent.click(
      within(sidebar).getByRole("button", { name: "Show details" }),
    );
    expect(within(sidebar).getByText(/Short hands-on drills/)).toBeTruthy();
    expect(
      within(sidebar).getByText("Prefers concrete debugging exercises."),
    ).toBeTruthy();
  });

  it("opens Challenge Focused Study View with breadcrumb, 3 progressive tabs, rubric, and Escape immunity", () => {
    renderWorkspace();
    fireEvent.click(
      screen.getByRole("button", {
        name: "View details: Baseline transactional drill",
      }),
    );

    const studyView = screen.getByRole("region", { name: "Details" });
    expect(screen.queryByRole("dialog", { name: "Details" })).toBeNull();

    // Pressing Escape does not close the Focused Study View
    fireEvent.keyDown(studyView, { key: "Escape" });
    expect(screen.getByRole("region", { name: "Details" })).toBeTruthy();

    // Breadcrumb & header
    expect(
      within(studyView).getByRole("navigation", { name: "Roadmap navigation" }),
    ).toBeTruthy();
    expect(
      within(studyView).getByText("Reference Challenge (baseline)"),
    ).toBeTruthy();
    expect(
      within(studyView).getByText(
        "Establishes your current transactional SQL baseline.",
      ),
    ).toBeTruthy();

    // Tab 1: Learn
    expect(
      within(studyView).getByText(
        "Transactions group reads and writes into one atomic unit.",
      ),
    ).toBeTruthy();
    expect(
      within(studyView).getByText(
        "BEGIN -> SELECT FOR UPDATE -> UPDATE -> COMMIT",
      ),
    ).toBeTruthy();
    expect(
      within(studyView).getByText(
        "Checking balance before opening transaction",
      ),
    ).toBeTruthy();
    expect(
      within(studyView).getByText("PostgreSQL Explicit Locking"),
    ).toBeTruthy();

    // Tab 2: Practice
    fireEvent.click(
      within(studyView).getByRole("button", { name: "Got it, go to practice" }),
    );
    expect(within(studyView).getByText("1. Lock source account")).toBeTruthy();
    expect(
      within(studyView).getByText(
        "await tx.select().from(account).for('update')",
      ),
    ).toBeTruthy();
    fireEvent.click(
      within(studyView).getByRole("button", { name: "Stuck: show hint" }),
    );
    expect(
      within(studyView).getByText(
        "Order account IDs before locking to prevent deadlocks.",
      ),
    ).toBeTruthy();
    fireEvent.click(
      within(studyView).getByRole("button", { name: "Show example" }),
    );
    expect(within(studyView).getByText("Seat reservation lock")).toBeTruthy();

    // Tab 3: Verify
    fireEvent.click(
      within(studyView).getByRole("button", {
        name: "Done, verify deliverable",
      }),
    );
    expect(
      within(studyView).getByText("transferFunds() helper with rollback test"),
    ).toBeTruthy();
    expect(
      within(studyView).getByText(
        "Self-check rubric: done well vs. shallow (0/1)",
      ),
    ).toBeTruthy();
    fireEvent.click(within(studyView).getByRole("checkbox"));
    expect(
      within(studyView).getByText(
        "Self-check rubric: done well vs. shallow (1/1)",
      ),
    ).toBeTruthy();

    // Next challenge navigation
    fireEvent.click(within(studyView).getByRole("button", { name: "Next" }));
    expect(
      within(studyView).getByRole("heading", { name: "Index design mini-lab" }),
    ).toBeTruthy();
    // Legacy/minimal challenge fallback still displays instructions & criterion
    expect(within(studyView).getByText("Add a composite index.")).toBeTruthy();
    expect(
      within(studyView).getByText("Index scan replaces seq scan."),
    ).toBeTruthy();
  });

  it("renders Milestone v2 depth with subSkills, mastery toggles, exit criteria, and preserves v2 fields on save", async () => {
    save.mockResolvedValue({ ok: true });
    mastery.mockResolvedValue({ ok: true });
    renderWorkspace();

    fireEvent.click(
      screen.getByRole("button", {
        name: "View details: Relational schema & transactions",
      }),
    );

    const studyView = screen.getByRole("region", { name: "Details" });
    expect(
      within(studyView).getByText("Foundations must come before query tuning."),
    ).toBeTruthy();
    expect(
      within(studyView).getByText(
        "Model normalized tables and atomic transactions.",
      ),
    ).toBeTruthy();
    expect(
      within(studyView).getByText(
        "Pass an integration suite for concurrent bookings.",
      ),
    ).toBeTruthy();
    expect(
      within(studyView).getByText(
        "Running read-modify-write outside a transaction.",
      ),
    ).toBeTruthy();

    fireEvent.click(
      within(studyView).getByRole("checkbox", {
        name: /Transaction locks.*Already mastered/,
      }),
    );
    await waitFor(() =>
      expect(mastery).toHaveBeenCalledWith({
        goalId: "goal-1",
        topic: "Transaction locks",
        mastered: true,
      }),
    );

    // Edit milestone title and confirm pedagogicalSummary & challenge v2 fields are preserved
    fireEvent.click(
      within(studyView).getByRole("button", { name: "Edit milestone" }),
    );
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Relational schema v2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({
          content: expect.objectContaining({
            pedagogicalSummary: v2Proposal.pedagogicalSummary,
            milestones: expect.arrayContaining([
              expect.objectContaining({
                id: "m1",
                title: "Relational schema v2",
                whyThisPhaseNow: "Foundations must come before query tuning.",
                subSkills: v2Proposal.milestones[0].subSkills,
              }),
            ]),
            challenges: expect.arrayContaining([
              expect.objectContaining({
                id: "c1",
                conceptBriefing: v2Proposal.challenges[0].conceptBriefing,
                selfCheckRubric: v2Proposal.challenges[0].selfCheckRubric,
              }),
            ]),
          }),
        }),
      ),
    );
  });

  it("allows adding a milestone from Cockpit and removing a milestone in draft mode with challenge reassignment", async () => {
    save.mockResolvedValue({ ok: true });
    renderWorkspace();

    // 1. Add milestone via Cockpit dialog
    fireEvent.click(screen.getByRole("button", { name: "Add milestone" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Add milestone to roadmap",
    });
    fireEvent.change(within(dialog).getByLabelText("Title"), {
      target: { value: "Production observability" },
    });
    fireEvent.change(within(dialog).getByLabelText("Description"), {
      target: { value: "Add structured logs and metrics" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Add milestone" }),
    );

    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({
          content: expect.objectContaining({
            pedagogicalSummary: v2Proposal.pedagogicalSummary,
            milestones: expect.arrayContaining([
              expect.objectContaining({
                title: "Production observability",
                description: "Add structured logs and metrics",
              }),
            ]),
          }),
        }),
      ),
    );

    // 2. Remove milestone m1 in Focused Study View -> reassigns c1 and c2 to m2 and clears m2 prerequisite
    fireEvent.click(
      screen.getByRole("button", {
        name: "View details: Relational schema & transactions",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    const confirmDialog = await screen.findByRole("alertdialog");
    expect(within(confirmDialog).getByText(/2 linked challenges/)).toBeTruthy();
    fireEvent.click(
      within(confirmDialog).getByRole("button", { name: "Remove" }),
    );

    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    const removedPayload = save.mock.calls[1][0].content;
    expect(removedPayload.milestones).toHaveLength(2);
    expect(
      removedPayload.milestones.map((m: { id: string }) => m.id),
    ).not.toContain("m1");
    expect(
      removedPayload.milestones.find((m: { id: string }) => m.id === "m2")
        ?.prerequisiteMilestoneIds,
    ).toEqual([]);
    expect(
      removedPayload.challenges.every(
        (c: { milestoneId: string }) => c.milestoneId === "m2",
      ),
    ).toBe(true);
  });

  it("supports adding and removing milestones inside the full RoadmapEditor while preserving v2 fields", async () => {
    save.mockResolvedValue({ ok: true });
    renderWorkspace();

    const sidebar = screen.getByRole("complementary", {
      name: "This week’s load",
    });
    fireEvent.click(
      within(sidebar).getByRole("button", { name: "Edit proposal" }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Add milestone" }));
    const titleInputs = screen.getAllByLabelText("Title");
    const descriptionInputs = screen.getAllByLabelText("Description");
    fireEvent.change(titleInputs[2], {
      target: { value: "Added in editor" },
    });
    fireEvent.change(descriptionInputs[2], {
      target: { value: "Created in full editor" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Remove milestone 1" }));
    const confirmDialog = await screen.findByRole("alertdialog");
    fireEvent.click(
      within(confirmDialog).getByRole("button", { name: "Remove" }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    const saved = save.mock.calls[0][0].content;
    expect(saved.pedagogicalSummary).toBe(v2Proposal.pedagogicalSummary);
    expect(saved.milestones).toHaveLength(2);
    expect(
      saved.milestones.some(
        (m: { title: string }) => m.title === "Added in editor",
      ),
    ).toBe(true);
    expect(
      saved.challenges.every(
        (c: { milestoneId: string }) => c.milestoneId === "m2",
      ),
    ).toBe(true);
  });

  it("supports pt-BR Focused Study View tabs and breadcrumb labels", () => {
    renderWorkspace({}, "pt-BR");
    fireEvent.click(
      screen.getByRole("button", {
        name: "Ver detalhes: Baseline transactional drill",
      }),
    );
    const studyView = screen.getByRole("region", { name: "Detalhes" });
    expect(
      within(studyView).getByRole("button", { name: "Voltar à Lista" }),
    ).toBeTruthy();
    expect(
      within(studyView).getByRole("tab", { name: "1. Aprender" }),
    ).toBeTruthy();
    expect(
      within(studyView).getByRole("tab", { name: "2. Praticar (2)" }),
    ).toBeTruthy();
    expect(
      within(studyView).getByRole("tab", { name: "3. Verificar" }),
    ).toBeTruthy();
  });
});
