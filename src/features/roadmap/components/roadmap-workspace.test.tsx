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
import type { StudyScheduleDTO } from "@/features/goals/goals.schemas";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";

const generate = vi.fn();
const approve = vi.fn();
const completeSession = vi.fn();
const recordFinalProof = vi.fn();
const ensureSessionDetail = vi.fn();
const refresh = vi.fn();

vi.mock("@/features/roadmap/server/roadmap.actions", () => ({
  generateRoadmapAction: (...args: unknown[]) => generate(...args),
  approveRoadmapAction: (...args: unknown[]) => approve(...args),
  completeSessionAction: (...args: unknown[]) => completeSession(...args),
  recordFinalProofAction: (...args: unknown[]) => recordFinalProof(...args),
  ensureSessionDetailAction: (...args: unknown[]) =>
    ensureSessionDetail(...args),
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

import { RoadmapWorkspace } from "./roadmap-workspace";

const schedule: StudyScheduleDTO = {
  id: "schedule-1",
  userId: "user-1",
  timezone: "America/Sao_Paulo",
  mondayMinutes: 60,
  tuesdayMinutes: 0,
  wednesdayMinutes: 60,
  thursdayMinutes: 0,
  fridayMinutes: 60,
  saturdayMinutes: 0,
  sundayMinutes: 0,
  weeklyMinutes: 180,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const activeRoadmap: RoadmapProposalDTO = {
  id: "active-1",
  goalId: "goal-1",
  status: "completed",
  isActive: true,
  weekStart: "2026-12-07",
  timezone: "America/Sao_Paulo",
  progressDayIndex: 1,
  finalProofTaken: false,
  finalProofScore: null,
  milestones: [
    {
      id: "m1",
      title: "Foundations & Pitch",
      description: "Build core speaking confidence",
      competencyGoal: "Explain your work in 2 minutes clearly.",
      exitProof: "Record a 2-minute pitch with zero notes.",
      targetDate: "2027-02-01",
      topics: ["Opening hook", "Trade-offs"],
    },
    {
      id: "m2",
      title: "System Design Q&A",
      description: "Handle deep follow-ups",
      competencyGoal: "Defend scaling choices under constraints.",
      exitProof: "Pass a 15-minute mock Q&A.",
      targetDate: "2027-04-01",
      topics: ["Caching", "Queues"],
      prerequisiteMilestoneIds: ["m1"],
    },
  ],
  challenges: [
    {
      id: "11111111-1111-4111-8111-111111111111",
      milestoneId: "m1",
      title: "Missed baseline pitch",
      date: "2026-12-07",
      scheduledDateLabel: "Week 1 · Mon",
      durationMinutes: 45,
      modality: "speaking",
      focusSummary: "Record an unassisted 2-minute intro.",
      instructions: "Speak for two minutes.",
      completionCriterion: "2-minute pitch recorded",
      jitGenerated: true,
      completed: false,
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      milestoneId: "m1",
      title: "Explain system trade-offs",
      date: "2026-12-09",
      scheduledDateLabel: "Week 1 · Wed",
      durationMinutes: 45,
      modality: "practice",
      focusSummary: "Compare SQL and queue trade-offs out loud.",
      instructions: "Walk through two trade-offs.",
      completionCriterion: "Both trade-offs explained with concrete examples.",
      isReferenceChallenge: true,
      jitGenerated: true,
      completed: false,
      conceptBriefing: {
        summary: "Frame every architecture decision around bottlenecks.",
        mentalModel: "Constraint -> Option A vs B -> Chosen trade-off",
      },
      steps: [
        {
          title: "State the constraint",
          minutes: 15,
          instructions: "Name latency and consistency bounds first.",
          checkpoint: "Constraint stated in 1 sentence",
        },
        {
          title: "Defend the trade-off",
          minutes: 30,
          instructions: "Explain what you give up.",
          checkpoint: "Named 1 downside clearly",
        },
      ],
      workedExample: {
        title: "Read replica lag",
        scenario: "Choosing eventual consistency for analytics.",
        annotatedExample: "Trade-off: lower primary load vs. 2s read lag.",
      },
      deliverable: {
        artifact: "Two 90-second audio explanations",
        constraints: ["No reading from a script"],
      },
      selfCheckRubric: [
        {
          criterion: "Explicit downside",
          doneWell: "Named a concrete failure mode",
          doneShallow: "Listed only benefits",
        },
      ],
      resources: [
        {
          title: "Designing Data-Intensive Intro",
          url: "https://example.com/ddia",
          verifiedByWebSearch: true,
          searchQuery: "system design trade offs guide",
          focusSection: "Chapter 1",
          whyReadThis: "Clarifies latency vs throughput.",
        },
        {
          title: "Trade-off checklist",
          url: null,
          verifiedByWebSearch: false,
          searchQuery: "architecture trade off checklist",
          focusSection: "Summary",
          whyReadThis: "Quick review prompt.",
        },
      ],
    },
    {
      id: "33333333-3333-4333-8333-333333333333",
      milestoneId: "m2",
      title: "Mock scaling Q&A",
      date: "2026-12-11",
      scheduledDateLabel: "Week 2 · Fri",
      durationMinutes: 60,
      modality: "simulation",
      focusSummary: "Answer 3 follow-up scaling questions.",
      instructions: "Complete mock Q&A.",
      completionCriterion: "All 3 questions answered.",
      jitGenerated: false,
      completed: false,
    },
  ],
};

function show(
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
        goalTitle="Lead a technical interview in English"
        goalTargetDate="2027-06-30"
        goalSuccessCriterion="Pass a 20-minute mock technical interview"
        goalBaselineValue="Initial 30s intro"
        locale={locale}
        proposal={null}
        activeRoadmap={null}
        schedule={schedule}
        localToday="2026-12-07"
        isPro
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

describe("RoadmapWorkspace (Variant C + JIT Study + Final Proof)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders empty state for Pro and non-Pro and queues preview generation", async () => {
    generate.mockResolvedValue({ ok: true });
    const { rerender } = show({ isPro: false });

    expect(screen.getByText("Build your roadmap preview")).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: "Manage subscription" })
        .getAttribute("href"),
    ).toBe("/billing");

    rerender(
      <NextIntlClientProvider locale="en" messages={{ Goals: enGoals }}>
        <RoadmapWorkspace
          goalId="goal-1"
          goalTitle="Lead a technical interview in English"
          goalTargetDate="2027-06-30"
          goalSuccessCriterion="Pass a 20-minute mock technical interview"
          locale="en"
          proposal={null}
          schedule={schedule}
          localToday="2026-12-07"
          isPro
        />
      </NextIntlClientProvider>,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Generate roadmap preview" }),
    );
    await waitFor(() =>
      expect(generate).toHaveBeenCalledWith({ goalId: "goal-1", locale: "en" }),
    );
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("renders pending and failed generation states and allows retry", async () => {
    generate.mockResolvedValue({ ok: true });
    const pending: RoadmapProposalDTO = {
      ...activeRoadmap,
      id: "prop-pending",
      status: "pending",
      isActive: false,
      milestones: [],
      challenges: [],
    };
    const { rerender } = show({ proposal: pending });
    expect(screen.getByRole("status").textContent).toContain("background");

    rerender(
      <NextIntlClientProvider locale="en" messages={{ Goals: enGoals }}>
        <RoadmapWorkspace
          goalId="goal-1"
          goalTargetDate="2027-06-30"
          locale="en"
          proposal={{ ...pending, status: "failed" }}
          schedule={schedule}
          localToday="2026-12-07"
          isPro
        />
      </NextIntlClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(generate).toHaveBeenCalledOnce());
  });

  it("renders locked Variant C Ribbon, 7/5 Studio, Pending backlog, and MilestoneDrawer without Coach controls", () => {
    show({ activeRoadmap });

    // No Coach controls on active locked roadmap
    expect(
      screen.queryByRole("region", { name: "Preview to confirm" }),
    ).toBeNull();
    expect(
      screen.queryByLabelText(
        "Ask the Coach for a preview adjustment before confirming",
      ),
    ).toBeNull();

    // Ribbon + Final Proof card
    const ribbon = screen.getByRole("region", { name: "Milestone ribbon" });
    expect(within(ribbon).getByText("Foundations & Pitch")).toBeTruthy();
    expect(within(ribbon).getByText("System Design Q&A")).toBeTruthy();
    expect(
      within(ribbon).getByText("Pass a 20-minute mock technical interview"),
    ).toBeTruthy();

    // Next session hero card + pending backlog
    expect(
      screen.getAllByText("Explain system trade-offs").length,
    ).toBeGreaterThan(0);
    expect(screen.getByText("Pending (1)")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Resume" })).toBeTruthy();
    expect(
      screen.getByText("Record a 2-minute pitch with zero notes."),
    ).toBeTruthy();

    // Open MilestoneDrawer
    fireEvent.click(
      within(ribbon).getByRole("button", { name: /Foundations & Pitch/ }),
    );
    const drawer = screen.getByRole("dialog");
    expect(
      within(drawer).getByText("Explain your work in 2 minutes clearly."),
    ).toBeTruthy();
    expect(within(drawer).getByText("Opening hook")).toBeTruthy();
    expect(within(drawer).getByRole("button", { name: "Start" })).toBeTruthy();
  });

  it("opens SessionStudyView, toggles rubric, and completes session advancing linear progress", async () => {
    const updatedRoadmap: RoadmapProposalDTO = {
      ...activeRoadmap,
      progressDayIndex: 2,
      challenges: activeRoadmap.challenges.map((c) =>
        c.id === "22222222-2222-4222-8222-222222222222"
          ? {
              ...c,
              completed: true,
              completedNote: "Nailed the latency trade-off.",
            }
          : c,
      ),
    };
    completeSession.mockResolvedValue({ ok: true, proposal: updatedRoadmap });

    show({ activeRoadmap });

    fireEvent.click(screen.getByRole("button", { name: "Start now" }));

    expect(
      screen.getByText("Frame every architecture decision around bottlenecks."),
    ).toBeTruthy();
    expect(screen.getByText("1. State the constraint")).toBeTruthy();
    expect(screen.getByText("Read replica lag")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Open" }).getAttribute("href"),
    ).toBe("https://example.com/ddia");
    expect(
      screen.getByRole("link", { name: "Search" }).getAttribute("href"),
    ).toContain("google.com/search?q=architecture%20trade%20off%20checklist");

    const rubricBtn = screen.getByRole("button", { name: /Explicit downside/ });
    expect(rubricBtn.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(rubricBtn);
    expect(rubricBtn.getAttribute("aria-pressed")).toBe("true");

    fireEvent.change(
      screen.getByLabelText("Short note on your attempt (optional)"),
      { target: { value: "Nailed the latency trade-off." } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Complete session and advance" }),
    );

    await waitFor(() =>
      expect(completeSession).toHaveBeenCalledWith({
        goalId: "goal-1",
        challengeId: "22222222-2222-4222-8222-222222222222",
        note: "Nailed the latency trade-off.",
      }),
    );

    // Returns to Variant C studio with updated progress
    await waitFor(() => expect(screen.getByText("33%")).toBeTruthy());
  });

  it("triggers JIT session enrichment when opening an unhydrated session directly via initialSessionId", async () => {
    const enrichedChallenge = {
      ...activeRoadmap.challenges[2],
      jitGenerated: true,
      conceptBriefing: {
        summary: "Scale reads first, then shard writes.",
        mentalModel: "Cache -> Read replica -> Partition",
      },
    };
    let resolveJit!: (value: unknown) => void;
    ensureSessionDetail.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveJit = resolve;
        }),
    );

    show({
      activeRoadmap,
      initialSessionId: "33333333-3333-4333-8333-333333333333",
    });

    expect(
      screen.getByText("Preparing session details on demand..."),
    ).toBeTruthy();

    resolveJit({ ok: true, challenge: enrichedChallenge });

    expect(
      await screen.findByText("Scale reads first, then shard writes."),
    ).toBeTruthy();
    expect(ensureSessionDetail).toHaveBeenCalledWith({
      goalId: "goal-1",
      challengeId: "33333333-3333-4333-8333-333333333333",
    });
  });

  it("records Final Proof when all sessions are completed in pt-BR", async () => {
    const allDone: RoadmapProposalDTO = {
      ...activeRoadmap,
      progressDayIndex: 3,
      challenges: activeRoadmap.challenges.map((c) => ({
        ...c,
        completed: true,
      })),
    };
    const proofDone: RoadmapProposalDTO = {
      ...allDone,
      finalProofTaken: true,
      finalProofScore: 92,
    };
    recordFinalProof.mockResolvedValue({ ok: true, proposal: proofDone });

    show({ activeRoadmap: allDone }, "pt-BR");

    fireEvent.click(
      screen.getByRole("button", { name: "Registrar prova final" }),
    );
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Pontuação (0–100)"), {
      target: { value: "92" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Confirmar prova final" }),
    );

    await waitFor(() =>
      expect(recordFinalProof).toHaveBeenCalledWith({
        goalId: "goal-1",
        score: 92,
      }),
    );
    expect(await screen.findByText("Prova final registrada")).toBeTruthy();
    expect(screen.getByText("92/100")).toBeTruthy();
    expect(
      screen.getByText("Linha de base inicial: Initial 30s intro"),
    ).toBeTruthy();
  });
});
