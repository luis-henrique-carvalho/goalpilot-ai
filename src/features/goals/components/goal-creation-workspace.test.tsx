import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import enGoals from "../../../../messages/en/goals.json";
import ptBrGoals from "../../../../messages/pt-BR/goals.json";
import { DiagnosticCoachRequestError } from "@/features/goals/diagnostic-coach-client";
import { buildDiagnosticDraftPayload } from "@/features/goals/diagnostic-draft-utils";
import type { StudyScheduleDTO } from "@/features/goals/goals.schemas";

const mockPush = vi.fn();
const mockRefresh = vi.fn();
const mockToastAdd = vi.fn();
const mockCreateLearningGoalAction = vi.fn();

vi.mock("@/features/goals/server/goals.actions", () => ({
  createLearningGoalAction: (...args: unknown[]) =>
    mockCreateLearningGoalAction(...args),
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

import { GoalCreationWorkspace } from "./goal-creation-workspace";
import { GoalSubscriptionRequiredCard } from "./goal-subscription-required-card";

function renderWithIntl(ui: ReactNode, locale: "en" | "pt-BR" = "en") {
  const goalsMessages = locale === "pt-BR" ? ptBrGoals : enGoals;
  return render(
    <NextIntlClientProvider locale={locale} messages={{ Goals: goalsMessages }}>
      {ui}
    </NextIntlClientProvider>,
  );
}

function futureIsoDate(daysFromToday: number): string {
  const now = new Date();
  const future = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + daysFromToday,
    ),
  );
  const year = String(future.getUTCFullYear()).padStart(4, "0");
  const month = String(future.getUTCMonth() + 1).padStart(2, "0");
  const day = String(future.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const existingSchedule: StudyScheduleDTO = {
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

describe("GoalSubscriptionRequiredCard", () => {
  it("renders a /billing CTA and a link back to /goals without duplicating description", () => {
    renderWithIntl(<GoalSubscriptionRequiredCard />);

    expect(screen.getByText("Pro Subscription required")).toBeTruthy();
    expect(
      screen.getAllByText(enGoals.subscriptionGate.description),
    ).toHaveLength(1);
    const upgradeLink = screen.getByText("Upgrade in Billing").closest("a");
    expect(upgradeLink?.getAttribute("href")).toBe("/billing");

    const backLink = screen.getByText("Back to goals").closest("a");
    expect(backLink?.getAttribute("href")).toBe("/goals");
  });
});

describe("GoalCreationWorkspace", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("pre-fills Monday–Sunday minutes, timezone, and shared schedule indicator when initialStudySchedule is provided", () => {
    renderWithIntl(
      <GoalCreationWorkspace initialStudySchedule={existingSchedule} />,
    );

    expect(screen.getByText("Shared schedule loaded")).toBeTruthy();
    expect(
      screen.getByText(
        "Pre-filled from your existing Study Schedule. Updates here apply across all your Learning Goals.",
      ),
    ).toBeTruthy();

    expect((screen.getByLabelText("Mon") as HTMLInputElement).value).toBe("30");
    expect((screen.getByLabelText("Tue") as HTMLInputElement).value).toBe("30");
    expect((screen.getByLabelText("Wed") as HTMLInputElement).value).toBe("30");
    expect((screen.getByLabelText("Thu") as HTMLInputElement).value).toBe("30");
    expect((screen.getByLabelText("Fri") as HTMLInputElement).value).toBe("30");
    expect((screen.getByLabelText("Sat") as HTMLInputElement).value).toBe("0");
    expect((screen.getByLabelText("Sun") as HTMLInputElement).value).toBe("0");
    expect(
      (screen.getByLabelText("Timezone (IANA)") as HTMLInputElement).value,
    ).toBe("America/Sao_Paulo");
  });

  it("shows feasibility warning on a tight deadline and supports extending the target date", () => {
    renderWithIntl(
      <GoalCreationWorkspace initialStudySchedule={existingSchedule} />,
    );

    const tightDate = futureIsoDate(7);
    const targetDateInput = screen.getByLabelText(
      "Target date",
    ) as HTMLInputElement;
    fireEvent.change(targetDateInput, { target: { value: tightDate } });

    expect(screen.getByText("Timeline may be too tight")).toBeTruthy();
    expect(screen.getByText(/below the recommended 10h minimum/i)).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "Extend target date +4 weeks" }),
    );

    expect(targetDateInput.value).toBe(futureIsoDate(35));
  });

  it("keeps baseline marked Pending when omitted, submits payload, and redirects to /goals", async () => {
    const validFutureDate = futureIsoDate(90);
    mockCreateLearningGoalAction.mockResolvedValueOnce({
      ok: true,
      goal: {
        id: "goal_1",
        userId: "usr_1",
        outcome: "Build a 10-portrait photography portfolio",
        targetDate: validFutureDate,
        currentLevel: null,
        successCriterion: "10 portraits evaluated by rubric",
        targetValue: null,
        baselineValue: null,
        baselineStatus: "pending",
        firstChallenge: "Take 1 portrait in natural window light",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    });

    renderWithIntl(<GoalCreationWorkspace initialStudySchedule={null} />);

    expect(screen.queryByText("Shared schedule loaded")).toBeNull();
    expect(screen.getByText("Pending")).toBeTruthy();
    const timezoneInput = screen.getByLabelText(
      "Timezone (IANA)",
    ) as HTMLInputElement;
    expect(timezoneInput.value.length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText("Desired outcome"), {
      target: { value: "Build a 10-portrait photography portfolio" },
    });
    fireEvent.change(screen.getByLabelText("Target date"), {
      target: { value: validFutureDate },
    });
    fireEvent.change(screen.getByLabelText("Success criterion"), {
      target: { value: "10 portraits evaluated by rubric" },
    });
    fireEvent.change(screen.getByLabelText("Agreed first Challenge"), {
      target: { value: "Take 1 portrait in natural window light" },
    });
    fireEvent.change(screen.getByLabelText("Mon"), {
      target: { value: "60" },
    });
    fireEvent.change(timezoneInput, {
      target: { value: "America/Sao_Paulo" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Save Learning Goal" }));

    await waitFor(() => {
      expect(mockCreateLearningGoalAction).toHaveBeenCalledWith({
        outcome: "Build a 10-portrait photography portfolio",
        targetDate: validFutureDate,
        currentLevel: null,
        successCriterion: "10 portraits evaluated by rubric",
        targetValue: null,
        baselineValue: null,
        baselineStatus: "pending",
        firstChallenge: "Take 1 portrait in natural window light",
        studySchedule: {
          timezone: "America/Sao_Paulo",
          mondayMinutes: 60,
          tuesdayMinutes: 0,
          wednesdayMinutes: 0,
          thursdayMinutes: 0,
          fridayMinutes: 0,
          saturdayMinutes: 0,
          sundayMinutes: 0,
        },
      });
    });

    expect(mockToastAdd).toHaveBeenCalledWith({
      type: "success",
      title: "Learning Goal saved.",
    });
    expect(mockPush).toHaveBeenCalledWith("/goals");
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });

  it("surfaces FORBIDDEN server error with a /billing upgrade link", async () => {
    const validFutureDate = futureIsoDate(90);
    mockCreateLearningGoalAction.mockResolvedValueOnce({
      ok: false,
      errorCode: "FORBIDDEN",
    });

    renderWithIntl(
      <GoalCreationWorkspace initialStudySchedule={existingSchedule} />,
    );

    fireEvent.change(screen.getByLabelText("Desired outcome"), {
      target: { value: "Learn conversational Spanish" },
    });
    fireEvent.change(screen.getByLabelText("Target date"), {
      target: { value: validFutureDate },
    });
    fireEvent.change(screen.getByLabelText("Success criterion"), {
      target: { value: "Hold a 10-minute conversation" },
    });
    fireEvent.change(screen.getByLabelText("Agreed first Challenge"), {
      target: { value: "Record a 2-minute self-introduction" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Save Learning Goal" }));

    expect(
      await screen.findByText(
        "An active Pro Subscription is required to create Learning Goals.",
      ),
    ).toBeTruthy();
    const billingLink = screen.getByText("Upgrade in Billing").closest("a");
    expect(billingLink?.getAttribute("href")).toBe("/billing");
  });

  it("syncs Coach draftUpdates in active pt-BR locale into editable summary fields without clobbering manual edits", async () => {
    const validFutureDate = futureIsoDate(90);
    const requestDiagnosticTurn = vi.fn().mockResolvedValueOnce({
      ok: true,
      reply:
        "Excelente foco! Preenchi o resultado e o primeiro Desafio no card ao lado.",
      draftUpdates: {
        outcome: "Portfólio com 10 retratos em luz natural",
        targetDate: validFutureDate,
        successCriterion: "10 retratos avaliados com rubrica de luz",
        targetValue: "10 retratos",
        baselineStatus: "pending",
        firstChallenge: "Fotografar 1 retrato perto de uma janela",
      },
      feasibilityNote:
        "Com 150 min/semana em 13 semanas você terá margem confortável.",
      readyToConfirm: true,
      meta: {
        provider: "openai",
        model: "gpt-4o-mini",
        durationMs: 140,
      },
    });

    renderWithIntl(
      <GoalCreationWorkspace
        initialStudySchedule={existingSchedule}
        requestDiagnosticTurn={requestDiagnosticTurn}
      />,
      "pt-BR",
    );

    const currentLevelInput = screen.getByLabelText(
      ptBrGoals.summary.currentLevelLabel,
    ) as HTMLInputElement;
    fireEvent.change(currentLevelInput, {
      target: { value: "Iniciante no modo manual" },
    });

    fireEvent.change(screen.getByLabelText(ptBrGoals.coach.inputLabel), {
      target: { value: "Quero montar um portfólio de retratos" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: ptBrGoals.coach.sendButton }),
    );

    expect(
      await screen.findByText(
        "Excelente foco! Preenchi o resultado e o primeiro Desafio no card ao lado.",
      ),
    ).toBeTruthy();

    expect(requestDiagnosticTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        locale: "pt-BR",
        draft: expect.objectContaining({
          currentLevel: "Iniciante no modo manual",
          weeklyMinutes: 150,
          timezone: "America/Sao_Paulo",
        }),
      }),
    );

    expect(
      (
        screen.getByLabelText(
          ptBrGoals.summary.outcomeLabel,
        ) as HTMLTextAreaElement
      ).value,
    ).toBe("Portfólio com 10 retratos em luz natural");
    expect(
      (
        screen.getByLabelText(
          ptBrGoals.summary.targetDateLabel,
        ) as HTMLInputElement
      ).value,
    ).toBe(validFutureDate);
    expect(currentLevelInput.value).toBe("Iniciante no modo manual");
    expect(
      (
        screen.getByLabelText(
          ptBrGoals.summary.successCriterionLabel,
        ) as HTMLTextAreaElement
      ).value,
    ).toBe("10 retratos avaliados com rubrica de luz");
    expect(
      (
        screen.getByLabelText(
          ptBrGoals.summary.targetValueLabel,
        ) as HTMLInputElement
      ).value,
    ).toBe("10 retratos");
    expect(
      (
        screen.getByLabelText(
          ptBrGoals.summary.firstChallengeLabel,
        ) as HTMLTextAreaElement
      ).value,
    ).toBe("Fotografar 1 retrato perto de uma janela");
    expect(
      screen.getAllByText(ptBrGoals.coach.readyToConfirmBadge).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByText(
        "Com 150 min/semana em 13 semanas você terá margem confortável.",
      ),
    ).toBeTruthy();
  });

  it("allows completing and saving the Learning Goal manually when AI Coach fails with 503", async () => {
    const validFutureDate = futureIsoDate(75);
    const requestDiagnosticTurn = vi
      .fn()
      .mockRejectedValueOnce(new DiagnosticCoachRequestError("AI_UNAVAILABLE"));

    mockCreateLearningGoalAction.mockResolvedValueOnce({
      ok: true,
      goal: {
        id: "goal_manual_1",
        userId: "usr_1",
        outcome: "Hold a 15-minute technical interview in English",
        targetDate: validFutureDate,
        currentLevel: null,
        successCriterion: "Complete 2 mock interviews using STAR rubric",
        targetValue: null,
        baselineValue: null,
        baselineStatus: "pending",
        firstChallenge: "Record a 3-minute introduction about a recent project",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    });

    renderWithIntl(
      <GoalCreationWorkspace
        initialStudySchedule={existingSchedule}
        requestDiagnosticTurn={requestDiagnosticTurn}
      />,
      "en",
    );

    fireEvent.change(screen.getByLabelText("Message to Coach"), {
      target: { value: "Help me practice English interviews" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(
      await screen.findByText("Coach is temporarily unavailable"),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Desired outcome"), {
      target: { value: "Hold a 15-minute technical interview in English" },
    });
    fireEvent.change(screen.getByLabelText("Target date"), {
      target: { value: validFutureDate },
    });
    fireEvent.change(screen.getByLabelText("Success criterion"), {
      target: { value: "Complete 2 mock interviews using STAR rubric" },
    });
    fireEvent.change(screen.getByLabelText("Agreed first Challenge"), {
      target: {
        value: "Record a 3-minute introduction about a recent project",
      },
    });

    fireEvent.click(screen.getByRole("button", { name: "Save Learning Goal" }));

    await waitFor(() => {
      expect(mockCreateLearningGoalAction).toHaveBeenCalledWith({
        outcome: "Hold a 15-minute technical interview in English",
        targetDate: validFutureDate,
        currentLevel: null,
        successCriterion: "Complete 2 mock interviews using STAR rubric",
        targetValue: null,
        baselineValue: null,
        baselineStatus: "pending",
        firstChallenge: "Record a 3-minute introduction about a recent project",
        studySchedule: {
          timezone: "America/Sao_Paulo",
          mondayMinutes: 30,
          tuesdayMinutes: 30,
          wednesdayMinutes: 30,
          thursdayMinutes: 30,
          fridayMinutes: 30,
          saturdayMinutes: 0,
          sundayMinutes: 0,
        },
      });
    });

    expect(mockPush).toHaveBeenCalledWith("/goals");
  });

  it("gates ready-to-confirm badge and hint on required summary fields even when Coach returns readyToConfirm: true", async () => {
    const validFutureDate = futureIsoDate(90);
    const requestDiagnosticTurn = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        reply: "Tell me your first Challenge when ready.",
        draftUpdates: {
          outcome: "Build a 10-portrait photography portfolio",
          targetDate: validFutureDate,
          successCriterion: "10 portraits evaluated by rubric",
        },
        readyToConfirm: true,
        meta: {
          provider: "openai",
          model: "gpt-4o-mini",
          durationMs: 110,
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        reply: "Everything is populated now.",
        draftUpdates: {
          firstChallenge: "Take 1 portrait in natural window light",
        },
        readyToConfirm: true,
        meta: {
          provider: "openai",
          model: "gpt-4o-mini",
          durationMs: 90,
        },
      });

    renderWithIntl(
      <GoalCreationWorkspace
        initialStudySchedule={existingSchedule}
        requestDiagnosticTurn={requestDiagnosticTurn}
      />,
      "en",
    );

    const coachInput = screen.getByLabelText(enGoals.coach.inputLabel);
    fireEvent.change(coachInput, {
      target: { value: "I want a photography portfolio" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: enGoals.coach.sendButton }),
    );

    expect(
      await screen.findByText("Tell me your first Challenge when ready."),
    ).toBeTruthy();
    expect(screen.queryByText(enGoals.coach.readyToConfirmBadge)).toBeNull();
    expect(screen.queryByText(enGoals.coach.readyToConfirmHint)).toBeNull();

    fireEvent.change(coachInput, {
      target: { value: "My first step is taking 1 portrait" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: enGoals.coach.sendButton }),
    );

    expect(
      await screen.findByText("Everything is populated now."),
    ).toBeTruthy();
    expect(
      screen.getAllByText(enGoals.coach.readyToConfirmBadge).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText(enGoals.coach.readyToConfirmHint)).toBeTruthy();

    // Clearing a required field removes the ready-to-confirm badge and hint immediately.
    const outcomeInput = screen.getByLabelText(
      enGoals.summary.outcomeLabel,
    ) as HTMLTextAreaElement;
    fireEvent.change(outcomeInput, { target: { value: "" } });
    expect(screen.queryByText(enGoals.coach.readyToConfirmBadge)).toBeNull();
    expect(screen.queryByText(enGoals.coach.readyToConfirmHint)).toBeNull();

    // Restoring outcome brings it back, and zeroing weekly minutes removes it again.
    fireEvent.change(outcomeInput, {
      target: { value: "Build a 10-portrait photography portfolio" },
    });
    expect(
      screen.getAllByText(enGoals.coach.readyToConfirmBadge).length,
    ).toBeGreaterThan(0);

    for (const day of ["Mon", "Tue", "Wed", "Thu", "Fri"]) {
      fireEvent.change(screen.getByLabelText(day), { target: { value: "0" } });
    }
    expect(screen.queryByText(enGoals.coach.readyToConfirmBadge)).toBeNull();
    expect(screen.queryByText(enGoals.coach.readyToConfirmHint)).toBeNull();
  });

  it("syncs Coach draftUpdates.studySchedule into the schedule grid, updates weekly total to 150, clears stale schedule errors, and sends studySchedule in diagnostic payload", async () => {
    const validFutureDate = futureIsoDate(90);
    const requestDiagnosticTurn = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        reply:
          "Great — I added Tuesday, Thursday, and Saturday study sessions and set your goal details.",
        draftUpdates: {
          outcome: "Build a 10-portrait photography portfolio",
          targetDate: validFutureDate,
          successCriterion: "10 portraits evaluated by rubric",
          firstChallenge: "Take 1 portrait in natural window light",
          studySchedule: {
            tuesdayMinutes: 45,
            thursdayMinutes: 45,
            saturdayMinutes: 60,
            timezone: "Europe/Lisbon",
          },
        },
        readyToConfirm: true,
        meta: {
          provider: "openai",
          model: "gpt-4o-mini",
          durationMs: 120,
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        reply: "Looks solid!",
        draftUpdates: {},
        readyToConfirm: true,
        meta: {
          provider: "openai",
          model: "gpt-4o-mini",
          durationMs: 85,
        },
      });

    renderWithIntl(
      <GoalCreationWorkspace
        initialStudySchedule={null}
        requestDiagnosticTurn={requestDiagnosticTurn}
      />,
      "en",
    );

    // Trigger stale validation errors before Coach fills schedule and target date.
    fireEvent.click(screen.getByRole("button", { name: "Save Learning Goal" }));
    expect(screen.getByText(enGoals.errors.weeklyMinutesPositive)).toBeTruthy();
    expect(screen.getByText(enGoals.errors.targetDateInvalid)).toBeTruthy();
    expect(screen.queryByText(enGoals.coach.readyToConfirmBadge)).toBeNull();

    const coachInput = screen.getByLabelText(enGoals.coach.inputLabel);
    fireEvent.change(coachInput, {
      target: {
        value:
          "I want a 10-portrait portfolio by 3 months from now, studying 45m Tue/Thu and 60m Sat in Europe/Lisbon.",
      },
    });
    fireEvent.click(
      screen.getByRole("button", { name: enGoals.coach.sendButton }),
    );

    expect(
      await screen.findByText(
        "Great — I added Tuesday, Thursday, and Saturday study sessions and set your goal details.",
      ),
    ).toBeTruthy();

    expect((screen.getByLabelText("Mon") as HTMLInputElement).value).toBe("0");
    expect((screen.getByLabelText("Tue") as HTMLInputElement).value).toBe("45");
    expect((screen.getByLabelText("Wed") as HTMLInputElement).value).toBe("0");
    expect((screen.getByLabelText("Thu") as HTMLInputElement).value).toBe("45");
    expect((screen.getByLabelText("Fri") as HTMLInputElement).value).toBe("0");
    expect((screen.getByLabelText("Sat") as HTMLInputElement).value).toBe("60");
    expect((screen.getByLabelText("Sun") as HTMLInputElement).value).toBe("0");
    expect(
      (screen.getByLabelText("Timezone (IANA)") as HTMLInputElement).value,
    ).toBe("Europe/Lisbon");

    expect(screen.getByText("2.5h / week (150 min)")).toBeTruthy();
    expect(screen.queryByText(enGoals.errors.weeklyMinutesPositive)).toBeNull();
    expect(screen.queryByText(enGoals.errors.targetDateInvalid)).toBeNull();

    expect(
      screen.getAllByText(enGoals.coach.readyToConfirmBadge).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText(enGoals.coach.readyToConfirmHint)).toBeTruthy();

    // Next Coach turn carries the synced per-day studySchedule in the /api/diagnostic draft payload.
    fireEvent.change(coachInput, {
      target: { value: "Can we double-check the schedule?" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: enGoals.coach.sendButton }),
    );

    await waitFor(() => {
      expect(requestDiagnosticTurn).toHaveBeenCalledTimes(2);
    });

    expect(requestDiagnosticTurn).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        draft: expect.objectContaining({
          weeklyMinutes: 150,
          timezone: "Europe/Lisbon",
          studySchedule: {
            mondayMinutes: 0,
            tuesdayMinutes: 45,
            wednesdayMinutes: 0,
            thursdayMinutes: 45,
            fridayMinutes: 0,
            saturdayMinutes: 60,
            sundayMinutes: 0,
            timezone: "Europe/Lisbon",
          },
        }),
      }),
    );

    const payload = buildDiagnosticDraftPayload(
      {
        outcome: "Build a 10-portrait photography portfolio",
        targetDate: validFutureDate,
        currentLevel: "",
        successCriterion: "10 portraits evaluated by rubric",
        targetValue: "",
        baselineValue: "",
        firstChallenge: "Take 1 portrait in natural window light",
        studySchedule: {
          timezone: "Europe/Lisbon",
          mondayMinutes: 0,
          tuesdayMinutes: 45,
          wednesdayMinutes: 0,
          thursdayMinutes: 45,
          fridayMinutes: 0,
          saturdayMinutes: 60,
          sundayMinutes: 0,
        },
      },
      150,
      "Europe/Lisbon",
    );
    expect(payload.studySchedule).toEqual({
      mondayMinutes: 0,
      tuesdayMinutes: 45,
      wednesdayMinutes: 0,
      thursdayMinutes: 45,
      fridayMinutes: 0,
      saturdayMinutes: 60,
      sundayMinutes: 0,
      timezone: "Europe/Lisbon",
    });
  });

  it("preserves learner edits made while a Coach turn is in flight and computes readiness and error clearing from the merged draft", async () => {
    const validFutureDate = futureIsoDate(90);
    let resolveTurn!: (value: {
      ok: true;
      reply: string;
      draftUpdates: {
        targetDate: string;
        successCriterion: string;
        firstChallenge: string;
        studySchedule: {
          thursdayMinutes: number;
          timezone: string;
        };
      };
      readyToConfirm: boolean;
      meta: {
        provider: "openai";
        model: string;
        durationMs: number;
      };
    }) => void;

    const requestDiagnosticTurn = vi.fn().mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveTurn = resolve;
        }),
    );

    renderWithIntl(
      <GoalCreationWorkspace
        initialStudySchedule={null}
        requestDiagnosticTurn={requestDiagnosticTurn}
      />,
      "en",
    );

    // Trigger stale validation errors before starting a Coach turn.
    fireEvent.click(screen.getByRole("button", { name: "Save Learning Goal" }));
    expect(screen.getByText(enGoals.errors.outcomeRequired)).toBeTruthy();
    expect(screen.getByText(enGoals.errors.weeklyMinutesPositive)).toBeTruthy();
    expect(screen.getByText(enGoals.errors.targetDateInvalid)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(enGoals.coach.inputLabel), {
      target: { value: "Help me plan my Spanish goal" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: enGoals.coach.sendButton }),
    );

    expect(requestDiagnosticTurn).toHaveBeenCalledTimes(1);

    // Edit outcome and Tuesday minutes while the Coach request is still in flight.
    fireEvent.change(screen.getByLabelText(enGoals.summary.outcomeLabel), {
      target: { value: "Speak conversational Spanish" },
    });
    fireEvent.change(screen.getByLabelText("Tue"), {
      target: { value: "45" },
    });

    resolveTurn({
      ok: true,
      reply:
        "Added your target date, criterion, first challenge, and Thursday session.",
      draftUpdates: {
        targetDate: validFutureDate,
        successCriterion: "Hold a 10-minute unscripted conversation",
        firstChallenge: "Record a 2-minute self-introduction",
        studySchedule: {
          thursdayMinutes: 45,
          timezone: "Europe/Lisbon",
        },
      },
      readyToConfirm: true,
      meta: {
        provider: "openai",
        model: "gpt-4o-mini",
        durationMs: 110,
      },
    });

    expect(
      await screen.findByText(
        "Added your target date, criterion, first challenge, and Thursday session.",
      ),
    ).toBeTruthy();

    expect(
      (
        screen.getByLabelText(
          enGoals.summary.outcomeLabel,
        ) as HTMLTextAreaElement
      ).value,
    ).toBe("Speak conversational Spanish");
    expect((screen.getByLabelText("Tue") as HTMLInputElement).value).toBe("45");
    expect((screen.getByLabelText("Thu") as HTMLInputElement).value).toBe("45");
    expect(
      (screen.getByLabelText("Timezone (IANA)") as HTMLInputElement).value,
    ).toBe("Europe/Lisbon");
    expect(screen.getByText("1.5h / week (90 min)")).toBeTruthy();

    expect(screen.queryByText(enGoals.errors.outcomeRequired)).toBeNull();
    expect(screen.queryByText(enGoals.errors.weeklyMinutesPositive)).toBeNull();
    expect(screen.queryByText(enGoals.errors.targetDateInvalid)).toBeNull();
    expect(
      screen.queryByText(enGoals.errors.successCriterionRequired),
    ).toBeNull();
    expect(
      screen.queryByText(enGoals.errors.firstChallengeRequired),
    ).toBeNull();

    expect(
      screen.getAllByText(enGoals.coach.readyToConfirmBadge).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText(enGoals.coach.readyToConfirmHint)).toBeTruthy();
  });

  it("preserves the Coach conversation transcript when switching mobile tabs between Coach and Summary", async () => {
    const validFutureDate = futureIsoDate(90);
    const requestDiagnosticTurn = vi.fn().mockResolvedValueOnce({
      ok: true,
      reply: "Awesome! I drafted your photography outcome in the summary.",
      draftUpdates: {
        outcome: "Build a 10-portrait natural light portfolio",
        targetDate: validFutureDate,
      },
      readyToConfirm: false,
      meta: {
        provider: "openai",
        model: "gpt-4o-mini",
        durationMs: 100,
      },
    });

    renderWithIntl(
      <GoalCreationWorkspace
        initialStudySchedule={existingSchedule}
        requestDiagnosticTurn={requestDiagnosticTurn}
      />,
      "en",
    );

    const coachButton = screen.getByRole("button", {
      name: new RegExp(`^${enGoals.workspace.coachTab}$`),
    });
    const summaryButton = screen.getByRole("button", {
      name: new RegExp(enGoals.workspace.summaryTab),
    });

    expect(coachButton.getAttribute("aria-pressed")).toBe("true");
    expect(summaryButton.getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByText(enGoals.workspace.updatedBadge)).toBeNull();

    fireEvent.change(screen.getByLabelText(enGoals.coach.inputLabel), {
      target: { value: "I want to learn portrait photography" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: enGoals.coach.sendButton }),
    );

    expect(
      await screen.findByText(
        "Awesome! I drafted your photography outcome in the summary.",
      ),
    ).toBeTruthy();
    expect(screen.getByText(enGoals.workspace.updatedBadge)).toBeTruthy();

    fireEvent.click(summaryButton);
    expect(summaryButton.getAttribute("aria-pressed")).toBe("true");
    expect(coachButton.getAttribute("aria-pressed")).toBe("false");
    expect(
      (
        screen.getByLabelText(
          enGoals.summary.outcomeLabel,
        ) as HTMLTextAreaElement
      ).value,
    ).toBe("Build a 10-portrait natural light portfolio");

    fireEvent.click(coachButton);
    expect(coachButton.getAttribute("aria-pressed")).toBe("true");
    expect(summaryButton.getAttribute("aria-pressed")).toBe("false");
    expect(
      screen.getByText("I want to learn portrait photography"),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Awesome! I drafted your photography outcome in the summary.",
      ),
    ).toBeTruthy();
  });

  it("syncs Coach diagnosticContext into collapsible Diagnostic brief, allows editing comma-separated tags and notes, and submits them", async () => {
    const validFutureDate = futureIsoDate(90);
    const requestDiagnosticTurn = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        reply: "Captured your stack and constraints in the Diagnostic brief.",
        draftUpdates: {
          outcome: "Master Playwright testing",
          targetDate: validFutureDate,
          successCriterion: "Ship stable E2E specs",
          firstChallenge: "Write a smoke test",
          diagnosticContext: {
            toolsOrStack: ["TypeScript", "Playwright"],
            blockers: ["Flaky selectors"],
            studyPreferences: [],
            constraints: ["Weeknights only"],
            notes: "Focus on accessible locators",
          },
        },
        readyToConfirm: true,
        meta: {
          provider: "openai",
          model: "gpt-4o-mini",
          durationMs: 115,
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        reply: "Noted your updated preferences.",
        draftUpdates: {},
        readyToConfirm: true,
        meta: {
          provider: "openai",
          model: "gpt-4o-mini",
          durationMs: 90,
        },
      });

    mockCreateLearningGoalAction.mockResolvedValueOnce({
      ok: true,
      goal: {
        id: "goal_brief_1",
        userId: "usr_1",
        outcome: "Master Playwright testing",
        targetDate: validFutureDate,
        currentLevel: null,
        successCriterion: "Ship stable E2E specs",
        targetValue: null,
        baselineValue: null,
        baselineStatus: "pending",
        firstChallenge: "Write a smoke test",
        diagnosticContext: {
          toolsOrStack: ["TypeScript", "Playwright", "Vitest"],
          blockers: [],
          studyPreferences: ["Hands-on drills"],
          constraints: ["Weeknights only"],
          notes: "Prefer role-based selectors",
        },
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    });

    renderWithIntl(
      <GoalCreationWorkspace
        initialStudySchedule={existingSchedule}
        requestDiagnosticTurn={requestDiagnosticTurn}
      />,
      "en",
    );

    const coachInput = screen.getByLabelText(enGoals.coach.inputLabel);
    fireEvent.change(coachInput, {
      target: { value: "I use TypeScript and Playwright on weeknights." },
    });
    fireEvent.click(
      screen.getByRole("button", { name: enGoals.coach.sendButton }),
    );

    expect(
      await screen.findByText(
        "Captured your stack and constraints in the Diagnostic brief.",
      ),
    ).toBeTruthy();

    // Collapsed preview displays extracted brief chips and detail count
    expect(screen.getByText("5 details")).toBeTruthy();
    expect(screen.getByText("Stack: TypeScript")).toBeTruthy();
    expect(screen.getByText("Focus on accessible locators")).toBeTruthy();

    // Expand Diagnostic brief and edit comma-separated items, chip removal, and notes
    const briefToggle = screen.getByRole("button", {
      name: /Diagnostic brief/i,
    });
    fireEvent.click(briefToggle);

    const toolsInput = screen.getByLabelText(
      enGoals.brief.fields.toolsOrStack.label,
    ) as HTMLInputElement;
    expect(toolsInput.value).toBe("TypeScript, Playwright");

    fireEvent.change(toolsInput, {
      target: { value: "TypeScript, Playwright, " },
    });
    expect(toolsInput.value).toBe("TypeScript, Playwright, ");

    fireEvent.change(toolsInput, {
      target: { value: "TypeScript, Playwright, Vitest" },
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Remove Flaky selectors" }),
    );

    fireEvent.change(
      screen.getByLabelText(enGoals.brief.fields.studyPreferences.label),
      { target: { value: "Hands-on drills" } },
    );
    fireEvent.change(screen.getByLabelText(enGoals.brief.fields.notes.label), {
      target: { value: "Prefer role-based selectors" },
    });

    // Subsequent Coach turn receives the updated diagnosticContext
    fireEvent.change(coachInput, {
      target: { value: "I prefer hands-on drills." },
    });
    fireEvent.click(
      screen.getByRole("button", { name: enGoals.coach.sendButton }),
    );

    await waitFor(() => {
      expect(requestDiagnosticTurn).toHaveBeenCalledTimes(2);
    });
    expect(requestDiagnosticTurn).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        draft: expect.objectContaining({
          diagnosticContext: {
            toolsOrStack: ["TypeScript", "Playwright", "Vitest"],
            blockers: [],
            studyPreferences: ["Hands-on drills"],
            constraints: ["Weeknights only"],
            notes: "Prefer role-based selectors",
          },
        }),
      }),
    );

    fireEvent.click(
      screen.getByRole("button", { name: enGoals.summary.submitButton }),
    );

    await waitFor(() => {
      expect(mockCreateLearningGoalAction).toHaveBeenCalledWith(
        expect.objectContaining({
          diagnosticContext: {
            toolsOrStack: ["TypeScript", "Playwright", "Vitest"],
            blockers: [],
            studyPreferences: ["Hands-on drills"],
            constraints: ["Weeknights only"],
            notes: "Prefer role-based selectors",
          },
        }),
      );
    });
  });
});
