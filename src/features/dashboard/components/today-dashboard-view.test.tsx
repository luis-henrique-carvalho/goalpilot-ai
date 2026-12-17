import { fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import enDashboard from "../../../../messages/en/dashboard.json";
import ptBrDashboard from "../../../../messages/pt-BR/dashboard.json";
import enGoals from "../../../../messages/en/goals.json";
import ptBrGoals from "../../../../messages/pt-BR/goals.json";
import type {
  LearningGoalDTO,
  StudyScheduleDTO,
} from "@/features/goals/goals.schemas";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";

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
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/features/goals/server/goals.actions", () => ({
  updateLearningGoalAction: vi.fn(),
  deleteLearningGoalAction: vi.fn(),
}));

import { TodayDashboardView } from "./today-dashboard-view";

const sampleSchedule: StudyScheduleDTO = {
  id: "sch-1",
  userId: "usr-1",
  timezone: "America/Sao_Paulo",
  mondayMinutes: 45,
  tuesdayMinutes: 0,
  wednesdayMinutes: 45,
  thursdayMinutes: 0,
  fridayMinutes: 45,
  saturdayMinutes: 0,
  sundayMinutes: 0,
  weeklyMinutes: 135,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const sampleGoals: LearningGoalDTO[] = [
  {
    id: "goal-1",
    userId: "usr-1",
    outcome: "Lead technical interviews in English",
    targetDate: "2027-06-15",
    currentLevel: "Practicing",
    successCriterion: "20-minute mock interview",
    targetValue: null,
    baselineValue: null,
    baselineStatus: "pending",
    firstChallenge: "Record 2-minute intro",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "goal-2",
    userId: "usr-1",
    outcome: "Build 10-portrait photography portfolio",
    targetDate: "2027-08-01",
    currentLevel: "Beginner",
    successCriterion: "10 reviewed portraits",
    targetValue: null,
    baselineValue: null,
    baselineStatus: "pending",
    firstChallenge: "Shoot 1 portrait",
    createdAt: "2026-01-02T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
  },
];

const activeRoadmap: RoadmapProposalDTO = {
  id: "rm-1",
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
      title: "Foundations",
      description: "Core pitch",
      targetDate: "2027-02-01",
      topics: ["Intro"],
    },
  ],
  challenges: [
    {
      id: "c1",
      milestoneId: "m1",
      title: "Session 1",
      date: "2026-12-07",
      scheduledDateLabel: "Week 1 · Mon",
      durationMinutes: 45,
      modality: "speaking",
      focusSummary: "Intro pitch",
      instructions: "Intro pitch",
      completionCriterion: "Recorded",
      completed: true,
    },
    {
      id: "c2",
      milestoneId: "m1",
      title: "System trade-offs drill",
      date: "2026-12-09",
      scheduledDateLabel: "Week 1 · Wed",
      durationMinutes: 45,
      modality: "practice",
      focusSummary: "Explain two architecture trade-offs.",
      instructions: "Explain two trade-offs.",
      completionCriterion: "Recorded",
      completed: false,
    },
  ],
};

function renderToday(
  props: Partial<React.ComponentProps<typeof TodayDashboardView>> = {},
  locale: "en" | "pt-BR" = "pt-BR",
) {
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={{
        Dashboard: locale === "en" ? enDashboard : ptBrDashboard,
        Goals: locale === "en" ? enGoals : ptBrGoals,
      }}
    >
      <TodayDashboardView
        goals={sampleGoals}
        roadmapsByGoal={{
          "goal-1": { activeRoadmap, latestProposal: activeRoadmap },
          "goal-2": {
            activeRoadmap: null,
            latestProposal: {
              ...activeRoadmap,
              id: "rm-2",
              goalId: "goal-2",
              isActive: false,
            },
          },
        }}
        studySchedule={sampleSchedule}
        isPro
        locale={locale}
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

describe("TodayDashboardView (Hoje. 8/4 Decision Poster)", () => {
  it("renders today's next session poster with direct study link, real goal %, and opens ScheduleDrawer in pt-BR", () => {
    renderToday({}, "pt-BR");

    expect(screen.getByText("— HOJE · PRÓXIMA AÇÃO")).toBeTruthy();
    expect(
      screen.getByRole("heading", { level: 1, name: "Hoje." }),
    ).toBeTruthy();
    expect(screen.getByText("System trade-offs drill")).toBeTruthy();

    const startLink = screen.getByRole("button", {
      name: "Iniciar sessão de hoje",
    });
    expect(startLink.getAttribute("href")).toBe(
      "/goals?goalId=goal-1&session=c2",
    );

    const roadmapLink = screen.getByRole("button", {
      name: "Abrir roteiro completo",
    });
    expect(roadmapLink.getAttribute("href")).toBe("/goals?goalId=goal-1");

    expect(screen.getByText("Suas metas (2)")).toBeTruthy();
    expect(screen.getByText("50%")).toBeTruthy();
    expect(screen.getByText("1 de 2 sessões · 2.3 h/sem")).toBeTruthy();
    expect(screen.getByText("Prévia aguardando confirmação")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Ver agenda" }));
    const drawer = screen.getByRole("dialog");
    expect(within(drawer).getByText("Tempo semanal")).toBeTruthy();
  });

  it("renders empty state for free user and all-sessions-done Final Proof prompt in en", () => {
    const { rerender } = renderToday(
      {
        goals: [],
        roadmapsByGoal: {},
        studySchedule: null,
        isPro: false,
      },
      "en",
    );

    expect(screen.getByText("Define your first goal to start")).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: "View plans in Billing" })
        .getAttribute("href"),
    ).toBe("/billing");

    const allDone: RoadmapProposalDTO = {
      ...activeRoadmap,
      progressDayIndex: 2,
      challenges: activeRoadmap.challenges.map((c) => ({
        ...c,
        completed: true,
      })),
    };

    rerender(
      <NextIntlClientProvider
        locale="en"
        messages={{ Dashboard: enDashboard, Goals: enGoals }}
      >
        <TodayDashboardView
          goals={[sampleGoals[0]]}
          roadmapsByGoal={{
            "goal-1": { activeRoadmap: allDone, latestProposal: allDone },
          }}
          studySchedule={sampleSchedule}
          isPro
          locale="en"
        />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText("All planned sessions are complete.")).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: "Go to Final Proof" })
        .getAttribute("href"),
    ).toBe("/goals?goalId=goal-1");
  });
});
