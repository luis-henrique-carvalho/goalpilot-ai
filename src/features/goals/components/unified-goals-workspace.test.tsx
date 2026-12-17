import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import enGoals from "../../../../messages/en/goals.json";
import ptBrGoals from "../../../../messages/pt-BR/goals.json";
import type { EntitlementDTO } from "@/features/billing/billing.schemas";
import type {
  LearningGoalDTO,
  StudyScheduleDTO,
} from "@/features/goals/goals.schemas";

const mockPush = vi.fn();
const mockReplace = vi.fn();
const mockRefresh = vi.fn();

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
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    refresh: mockRefresh,
  }),
}));

vi.mock("@/features/roadmap/components/roadmap-workspace", () => ({
  RoadmapWorkspace: ({
    goalId,
    goalTitle,
    initialSessionId,
  }: {
    goalId: string;
    goalTitle?: string;
    initialSessionId?: string | null;
  }) => {
    const [localState, setLocalState] = useState("initial");
    return (
      <div
        data-testid="roadmap-workspace"
        data-goal-id={goalId}
        data-initial-session-id={initialSessionId ?? ""}
        data-local-state={localState}
      >
        <span>{goalTitle}</span>
        <button type="button" onClick={() => setLocalState("mutated")}>
          Mutate local state
        </button>
      </div>
    );
  },
}));

vi.mock("@/features/goals/server/goals.actions", () => ({
  createLearningGoalAction: vi.fn(),
  suggestGoalCriterionAction: vi.fn(),
  updateLearningGoalAction: vi.fn(),
  deleteLearningGoalAction: vi.fn(),
}));

import { UnifiedGoalsWorkspace } from "./unified-goals-workspace";

const proEntitlement: EntitlementDTO = {
  planKey: "pro",
  status: "active",
  billingInterval: "month",
  isPro: true,
  isTrialing: false,
  trialEligible: false,
  trialDays: 14,
  trialEndsAt: null,
  currentPeriodEnd: "2027-01-15T00:00:00.000Z",
  cancelAtPeriodEnd: false,
  hasStripeCustomer: true,
};

const freeEntitlement: EntitlementDTO = {
  planKey: "free",
  status: "canceled",
  billingInterval: null,
  isPro: false,
  isTrialing: false,
  trialEligible: false,
  trialDays: 14,
  trialEndsAt: null,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  hasStripeCustomer: true,
};

const sampleGoals: LearningGoalDTO[] = [
  {
    id: "goal_1",
    userId: "usr_1",
    outcome: "Conduzir entrevista técnica em inglês",
    targetDate: "2027-06-15",
    currentLevel: "Já pratico",
    successCriterion: "Entrevista simulada de 20 minutos sem apoio",
    targetValue: null,
    baselineValue: null,
    baselineStatus: "pending",
    firstChallenge: "Gravar apresentação de 2 minutos",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "goal_2",
    userId: "usr_1",
    outcome: "Montar portfólio de 10 retratos",
    targetDate: "2027-08-01",
    currentLevel: "Do zero",
    successCriterion: "10 retratos avaliados",
    targetValue: null,
    baselineValue: null,
    baselineStatus: "pending",
    firstChallenge: "Fotografar 1 retrato em luz natural",
    createdAt: "2026-01-02T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
  },
];

const sampleSchedule: StudyScheduleDTO = {
  id: "sch_1",
  userId: "usr_1",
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

describe("UnifiedGoalsWorkspace", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders selected goal roadmap directly, switches goals via tabs, opens shared Agenda drawer, and opens 3-step wizard", () => {
    render(
      <NextIntlClientProvider locale="pt-BR" messages={{ Goals: ptBrGoals }}>
        <UnifiedGoalsWorkspace
          goals={sampleGoals}
          selectedGoalId="goal_1"
          studySchedule={sampleSchedule}
          entitlement={proEntitlement}
          locale="pt-BR"
          proposal={null}
          activeRoadmap={null}
          otherGoalChallenges={[]}
          initialSessionId="sess_99"
        />
      </NextIntlClientProvider>,
    );

    const workspace = screen.getByTestId("roadmap-workspace");
    expect(workspace.getAttribute("data-goal-id")).toBe("goal_1");
    expect(workspace.getAttribute("data-initial-session-id")).toBe("sess_99");

    fireEvent.click(
      screen.getByRole("tab", { name: "Montar portfólio de 10 retratos" }),
    );
    expect(mockPush).toHaveBeenCalledWith("/goals?goalId=goal_2");

    fireEvent.click(screen.getByRole("button", { name: "Agenda" }));
    expect(screen.getByText("Tempo semanal")).toBeTruthy();
    expect(screen.getByText(/135 min \/ sem/)).toBeTruthy();
    expect(screen.getByText("Metas na sua agenda (2)")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("button", { name: "Nova meta" }));
    expect(screen.getByText(/NOVA META · PASSO 1 DE 3/)).toBeTruthy();
  });

  it("renders empty state for Pro user and opens wizard on CTA click", () => {
    render(
      <NextIntlClientProvider locale="en" messages={{ Goals: enGoals }}>
        <UnifiedGoalsWorkspace
          goals={[]}
          selectedGoalId={null}
          studySchedule={null}
          entitlement={proEntitlement}
          locale="en"
          proposal={null}
          activeRoadmap={null}
          otherGoalChallenges={[]}
        />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText(enGoals.dashboard.emptyTitle)).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: enGoals.dashboard.emptyProCta }),
    );
    expect(screen.getByText(/NEW GOAL · STEP 1 OF 3/)).toBeTruthy();
  });

  it("renders read-only banner and preserves saved goals for free users without New goal button", () => {
    render(
      <NextIntlClientProvider locale="en" messages={{ Goals: enGoals }}>
        <UnifiedGoalsWorkspace
          goals={sampleGoals}
          selectedGoalId="goal_1"
          studySchedule={sampleSchedule}
          entitlement={freeEntitlement}
          locale="en"
          proposal={null}
          activeRoadmap={null}
          otherGoalChallenges={[]}
        />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText(enGoals.dashboard.upgradeBannerTitle)).toBeTruthy();
    expect(
      screen
        .getByText(enGoals.dashboard.upgradeBannerCta)
        .closest("a")
        ?.getAttribute("href"),
    ).toBe("/billing");
    expect(screen.queryByRole("button", { name: "New goal" })).toBeNull();
    expect(screen.getByTestId("roadmap-workspace")).toBeTruthy();
  });

  it("remounts RoadmapWorkspace and resets its local state when switching selectedGoal across goal tabs", () => {
    const renderWorkspace = (selectedGoalId: string) => (
      <NextIntlClientProvider locale="en" messages={{ Goals: enGoals }}>
        <UnifiedGoalsWorkspace
          goals={sampleGoals}
          selectedGoalId={selectedGoalId}
          studySchedule={sampleSchedule}
          entitlement={proEntitlement}
          locale="en"
          proposal={null}
          activeRoadmap={null}
          otherGoalChallenges={[]}
        />
      </NextIntlClientProvider>
    );

    const { rerender } = render(renderWorkspace("goal_1"));

    expect(
      screen.getByTestId("roadmap-workspace").getAttribute("data-goal-id"),
    ).toBe("goal_1");
    expect(
      screen.getByTestId("roadmap-workspace").getAttribute("data-local-state"),
    ).toBe("initial");

    fireEvent.click(screen.getByRole("button", { name: "Mutate local state" }));
    expect(
      screen.getByTestId("roadmap-workspace").getAttribute("data-local-state"),
    ).toBe("mutated");

    rerender(renderWorkspace("goal_1"));
    expect(
      screen.getByTestId("roadmap-workspace").getAttribute("data-local-state"),
    ).toBe("mutated");

    fireEvent.click(
      screen.getByRole("tab", { name: "Montar portfólio de 10 retratos" }),
    );
    expect(mockPush).toHaveBeenCalledWith("/goals?goalId=goal_2");

    rerender(renderWorkspace("goal_2"));
    expect(
      screen.getByTestId("roadmap-workspace").getAttribute("data-goal-id"),
    ).toBe("goal_2");
    expect(
      screen.getByTestId("roadmap-workspace").getAttribute("data-local-state"),
    ).toBe("initial");
  });
});
