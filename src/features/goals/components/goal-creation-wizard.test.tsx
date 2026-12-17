import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import enGoals from "../../../../messages/en/goals.json";
import ptBrGoals from "../../../../messages/pt-BR/goals.json";
import type { StudyScheduleDTO } from "@/features/goals/goals.schemas";

const mockPush = vi.fn();
const mockRefresh = vi.fn();
const mockToastAdd = vi.fn();
const mockCreateLearningGoalAction = vi.fn();
const mockSuggestGoalCriterionAction = vi.fn();

vi.mock("@/features/goals/server/goals.actions", () => ({
  createLearningGoalAction: (...args: unknown[]) =>
    mockCreateLearningGoalAction(...args),
  suggestGoalCriterionAction: (...args: unknown[]) =>
    mockSuggestGoalCriterionAction(...args),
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
  useRouter: () => ({
    push: mockPush,
    refresh: mockRefresh,
  }),
}));

vi.mock("@/components/ui/toast", () => ({
  toast: {
    add: (...args: unknown[]) => mockToastAdd(...args),
  },
}));

import { GoalCreationWizard } from "./goal-creation-wizard";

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

function renderWizard(
  locale: "en" | "pt-BR",
  props: {
    initialStudySchedule?: StudyScheduleDTO | null;
    onCancel?: () => void;
    onCreated?: (goal: { id: string }) => void;
  } = {},
) {
  const messages = locale === "pt-BR" ? ptBrGoals : enGoals;
  return render(
    <NextIntlClientProvider locale={locale} messages={{ Goals: messages }}>
      <GoalCreationWizard
        initialStudySchedule={props.initialStudySchedule ?? null}
        onCancel={props.onCancel}
        onCreated={props.onCreated}
      />
    </NextIntlClientProvider>,
  );
}

describe("GoalCreationWizard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks advancing Step 1 with empty outcome, populates from example chip, and completes 3-step flow into /goals?goalId=<id>", async () => {
    mockSuggestGoalCriterionAction.mockResolvedValueOnce({
      ok: true,
      successCriterion:
        "Entrevista simulada de 20 minutos em inglês sem apoio externo",
      source: "ai",
    });
    mockCreateLearningGoalAction.mockResolvedValueOnce({
      ok: true,
      goal: {
        id: "goal_created_1",
        userId: "usr_1",
        outcome: "Conduzir entrevista técnica em inglês",
        targetDate: "2027-03-17",
        currentLevel: "Do zero",
        successCriterion:
          "Entrevista simulada de 20 minutos em inglês sem apoio externo",
        targetValue: null,
        baselineValue: null,
        baselineStatus: "pending",
        firstChallenge:
          "First practical step toward: Conduzir entrevista técnica em inglês",
        createdAt: "2026-12-17T00:00:00.000Z",
        updatedAt: "2026-12-17T00:00:00.000Z",
      },
    });

    renderWizard("pt-BR");

    fireEvent.click(
      screen.getByRole("button", { name: "Continuar para rotina" }),
    );
    expect(screen.getByRole("alert").textContent).toBe(
      ptBrGoals.errors.outcomeRequired,
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Conduzir entrevista técnica em inglês",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Do zero/i }));
    fireEvent.click(
      screen.getByRole("button", { name: "Continuar para rotina" }),
    );

    expect(screen.getByText("Quais dias da semana você reserva?")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "60 min" }));
    fireEvent.click(screen.getByRole("button", { name: "6 meses" }));
    expect(screen.getByText(/3\.0 h\/sem \(3 dias × 60 min\)/)).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "Definir prova final" }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Sugerir com IA" }));
    await waitFor(() => {
      expect(mockSuggestGoalCriterionAction).toHaveBeenCalledWith({
        outcome: "Conduzir entrevista técnica em inglês",
        currentLevel: "Do zero",
        locale: "pt-BR",
      });
    });

    const criterionInput = screen.getByLabelText(
      ptBrGoals.wizard.step3.criterionLabel,
    ) as HTMLTextAreaElement;
    expect(criterionInput.value).toBe(
      "Entrevista simulada de 20 minutos em inglês sem apoio externo",
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Gerar prévia do roteiro" }),
    );

    await waitFor(() => {
      expect(mockCreateLearningGoalAction).toHaveBeenCalledTimes(1);
    });

    expect(mockCreateLearningGoalAction).toHaveBeenCalledWith(
      expect.objectContaining({
        outcome: "Conduzir entrevista técnica em inglês",
        currentLevel: "Do zero",
        successCriterion:
          "Entrevista simulada de 20 minutos em inglês sem apoio externo",
        baselineStatus: "pending",
        studySchedule: expect.objectContaining({
          tuesdayMinutes: 60,
          thursdayMinutes: 60,
          saturdayMinutes: 60,
        }),
      }),
      { locale: "pt-BR" },
    );

    expect(mockPush).toHaveBeenCalledWith("/goals?goalId=goal_created_1");
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });

  it("prefills shared Study Schedule and validates 0 days + custom date on Step 2 (en)", () => {
    renderWizard("en", { initialStudySchedule: sampleSchedule });

    fireEvent.change(screen.getByLabelText(enGoals.wizard.step1.outcomeLabel), {
      target: { value: "Ship production AI evals" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Continue to schedule" }),
    );

    expect(
      screen.getByText(enGoals.wizard.step2.sharedScheduleHint),
    ).toBeTruthy();
    expect(screen.getByText(/2\.3 h\/wk \(3 days × 45 min\)/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Mon" }));
    fireEvent.click(screen.getByRole("button", { name: "Wed" }));
    fireEvent.click(screen.getByRole("button", { name: "Fri" }));

    fireEvent.click(screen.getByRole("button", { name: "Define final proof" }));
    expect(screen.getByRole("alert").textContent).toBe(
      enGoals.errors.weeklyMinutesPositive,
    );

    fireEvent.click(screen.getByRole("button", { name: "Mon" }));
    fireEvent.click(screen.getByRole("button", { name: "Custom date" }));
    fireEvent.change(
      screen.getByLabelText(enGoals.wizard.step2.customDateLabel),
      { target: { value: "2000-01-01" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Define final proof" }));
    expect(screen.getByRole("alert").textContent).toBe(
      enGoals.errors.targetDateFuture,
    );
  });

  it("surfaces FORBIDDEN error with billing upgrade link when submit fails", async () => {
    mockCreateLearningGoalAction.mockResolvedValueOnce({
      ok: false,
      errorCode: "FORBIDDEN",
    });

    renderWizard("en");

    fireEvent.change(screen.getByLabelText(enGoals.wizard.step1.outcomeLabel), {
      target: { value: "Learn Rust" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Continue to schedule" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Define final proof" }));

    fireEvent.change(
      screen.getByLabelText(enGoals.wizard.step3.criterionLabel),
      { target: { value: "Build a CLI crate with tests" } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Generate roadmap preview" }),
    );

    expect(await screen.findByText(enGoals.errors.FORBIDDEN)).toBeTruthy();
    expect(
      screen.getByText("Upgrade in Billing").closest("a")?.getAttribute("href"),
    ).toBe("/billing");
  });
});
