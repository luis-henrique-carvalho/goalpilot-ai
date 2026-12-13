import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import enGoals from "../../../../messages/en/goals.json";
import ptBrGoals from "../../../../messages/pt-BR/goals.json";
import type { EntitlementDTO } from "@/features/billing/billing.schemas";
import type {
  LearningGoalDTO,
  StudyScheduleDTO,
} from "@/features/goals/goals.schemas";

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
}));

import { LearningGoalsDashboard } from "./learning-goals-dashboard";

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

const sampleGoalPending: LearningGoalDTO = {
  id: "goal_1",
  userId: "usr_1",
  outcome: "Build a 10-portrait natural light portfolio",
  targetDate: "2027-06-15",
  currentLevel: "Beginner",
  successCriterion: "10 portraits evaluated by lighting rubric",
  targetValue: "10 portraits",
  baselineValue: null,
  baselineStatus: "pending",
  firstChallenge: "Shoot 1 outdoor portrait in soft morning shade",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const sampleSchedule: StudyScheduleDTO = {
  id: "sch_1",
  userId: "usr_1",
  timezone: "America/Sao_Paulo",
  mondayMinutes: 45,
  tuesdayMinutes: 45,
  wednesdayMinutes: 45,
  thursdayMinutes: 45,
  fridayMinutes: 45,
  saturdayMinutes: 60,
  sundayMinutes: 0,
  weeklyMinutes: 285,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("LearningGoalsDashboard", () => {
  it("renders saved goal with Pending baseline badge, first challenge, target date, and Study Schedule for Pro users", () => {
    render(
      <NextIntlClientProvider locale="en" messages={{ Goals: enGoals }}>
        <LearningGoalsDashboard
          goals={[sampleGoalPending]}
          studySchedule={sampleSchedule}
          entitlement={proEntitlement}
          locale="en"
        />
      </NextIntlClientProvider>,
    );

    expect(
      screen.getByText("Build a 10-portrait natural light portfolio"),
    ).toBeTruthy();
    expect(screen.getByText("Pending")).toBeTruthy();
    expect(
      screen.getByText("Shoot 1 outdoor portrait in soft morning shade"),
    ).toBeTruthy();
    expect(
      screen.getByText("10 portraits evaluated by lighting rubric"),
    ).toBeTruthy();
    expect(screen.getByText("Jun 15, 2027")).toBeTruthy();
    expect(screen.getByText("America/Sao_Paulo")).toBeTruthy();

    const newGoalLink = screen.getByText("New Goal").closest("a");
    expect(newGoalLink?.getAttribute("href")).toBe("/goals/new");
  });

  it("renders saved goals in read-only mode with a /billing CTA when user lacks active Pro subscription", () => {
    render(
      <NextIntlClientProvider locale="en" messages={{ Goals: enGoals }}>
        <LearningGoalsDashboard
          goals={[sampleGoalPending]}
          studySchedule={sampleSchedule}
          entitlement={freeEntitlement}
          locale="en"
        />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText("Read-only")).toBeTruthy();
    expect(
      screen.getByText("Build a 10-portrait natural light portfolio"),
    ).toBeTruthy();
    expect(screen.getByText("Pending")).toBeTruthy();
    expect(screen.queryByText("New Goal")).toBeNull();

    const billingLinks = screen.getAllByText("View plans in Billing");
    expect(billingLinks[0]?.closest("a")?.getAttribute("href")).toBe(
      "/billing",
    );
  });

  it("renders empty state for Pro user with 0 goals and links to /goals/new", () => {
    render(
      <NextIntlClientProvider locale="pt-BR" messages={{ Goals: ptBrGoals }}>
        <LearningGoalsDashboard
          goals={[]}
          studySchedule={null}
          entitlement={proEntitlement}
          locale="pt-BR"
        />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText("Nenhuma Meta de aprendizagem ainda")).toBeTruthy();
    expect(
      screen
        .getByText("Criar primeira meta")
        .closest("a")
        ?.getAttribute("href"),
    ).toBe("/goals/new");
    expect(
      screen.getByText("Nenhuma Agenda de estudos configurada"),
    ).toBeTruthy();
  });
});
