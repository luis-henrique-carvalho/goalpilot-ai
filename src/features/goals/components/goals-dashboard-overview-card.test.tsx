import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import enGoals from "../../../../messages/en/goals.json";
import ptBrGoals from "../../../../messages/pt-BR/goals.json";
import type { StudyScheduleDTO } from "@/features/goals/goals.schemas";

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

import { GoalsDashboardOverviewCard } from "./goals-dashboard-overview-card";

const sampleSchedule: StudyScheduleDTO = {
  id: "sch_1",
  userId: "usr_1",
  timezone: "America/Sao_Paulo",
  mondayMinutes: 30,
  tuesdayMinutes: 30,
  wednesdayMinutes: 30,
  thursdayMinutes: 30,
  fridayMinutes: 30,
  saturdayMinutes: 0,
  sundayMinutes: 0,
  weeklyMinutes: 150,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("GoalsDashboardOverviewCard", () => {
  it("renders active goal count, weekly hours, timezone, and /goals + /goals?new=1 CTAs for Pro users", () => {
    render(
      <NextIntlClientProvider locale="en" messages={{ Goals: enGoals }}>
        <GoalsDashboardOverviewCard
          goalsCount={2}
          studySchedule={sampleSchedule}
          isPro={true}
        />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText("Learning Goals")).toBeTruthy();
    expect(screen.getByText("2 active goals")).toBeTruthy();
    expect(screen.getByText("2.5h / week")).toBeTruthy();
    expect(screen.getByText("America/Sao_Paulo")).toBeTruthy();
    expect(
      screen.getByText("Manage goals").closest("a")?.getAttribute("href"),
    ).toBe("/goals");
    expect(
      screen.getByText("New goal").closest("a")?.getAttribute("href"),
    ).toBe("/goals?new=1");
  });

  it("renders schedule hint and /billing upgrade CTA for non-Pro users with no schedule", () => {
    render(
      <NextIntlClientProvider locale="pt-BR" messages={{ Goals: ptBrGoals }}>
        <GoalsDashboardOverviewCard
          goalsCount={0}
          studySchedule={null}
          isPro={false}
        />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText("Metas de aprendizagem")).toBeTruthy();
    expect(screen.getByText("Nenhuma meta ativa")).toBeTruthy();
    expect(screen.getByText(ptBrGoals.overview.noScheduleHint)).toBeTruthy();
    expect(
      screen.getByText("Gerenciar metas").closest("a")?.getAttribute("href"),
    ).toBe("/goals");
    expect(
      screen
        .getByText("Fazer upgrade em Assinatura")
        .closest("a")
        ?.getAttribute("href"),
    ).toBe("/billing");
    expect(screen.queryByText("Nova meta")).toBeNull();
  });
});
