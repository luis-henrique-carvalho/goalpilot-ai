import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import enGoals from "../../../../messages/en/goals.json";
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

function renderWithIntl(ui: ReactNode) {
  return render(
    <NextIntlClientProvider locale="en" messages={{ Goals: enGoals }}>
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
  it("renders a /billing CTA and a link back to /dashboard", () => {
    renderWithIntl(<GoalSubscriptionRequiredCard />);

    expect(screen.getByText("Pro Subscription required")).toBeTruthy();
    const upgradeLink = screen.getByText("Upgrade in Billing").closest("a");
    expect(upgradeLink?.getAttribute("href")).toBe("/billing");

    const backLink = screen.getByText("Back to dashboard").closest("a");
    expect(backLink?.getAttribute("href")).toBe("/dashboard");
  });
});

describe("GoalCreationWorkspace", () => {
  beforeEach(() => {
    vi.clearAllMocks();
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

  it("keeps baseline marked Pending when omitted, submits payload, and redirects to /dashboard", async () => {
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
    expect(mockPush).toHaveBeenCalledWith("/dashboard");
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
});
