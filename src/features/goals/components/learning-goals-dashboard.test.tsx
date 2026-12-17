import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import enGoals from "../../../../messages/en/goals.json";
import ptBrGoals from "../../../../messages/pt-BR/goals.json";
import type { EntitlementDTO } from "@/features/billing/billing.schemas";
import type {
  LearningGoalDTO,
  StudyScheduleDTO,
} from "@/features/goals/goals.schemas";

const mockPush = vi.fn();
const mockRefresh = vi.fn();
const mockToastAdd = vi.fn();
const mockUpdateLearningGoalAction = vi.fn();
const mockDeleteLearningGoalAction = vi.fn();

vi.mock("@/features/goals/server/goals.actions", () => ({
  updateLearningGoalAction: (...args: unknown[]) =>
    mockUpdateLearningGoalAction(...args),
  deleteLearningGoalAction: (...args: unknown[]) =>
    mockDeleteLearningGoalAction(...args),
}));

vi.mock("@/components/ui/toast", () => ({
  toast: {
    add: (...args: unknown[]) => mockToastAdd(...args),
  },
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
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders saved goal with Pending baseline badge, first challenge, target date, and Study Schedule prioritized first on mobile", () => {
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

    const scheduleWrapper = screen
      .getByText("Study Schedule")
      .closest(".order-first");
    expect(scheduleWrapper?.className).toContain("lg:order-last");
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

    expect(screen.getByText("Read-only mode")).toBeTruthy();
    expect(
      screen.getByText("Build a 10-portrait natural light portfolio"),
    ).toBeTruthy();
    expect(screen.getByText("Pending")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Edit/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Delete/i })).toBeNull();

    const billingLinks = screen.getAllByText("View plans in Billing");
    expect(billingLinks[0]?.closest("a")?.getAttribute("href")).toBe(
      "/billing",
    );
    expect(
      screen.getByText("Upgrade to edit").closest("a")?.getAttribute("href"),
    ).toBe("/billing");
  });

  it("renders wrappable recorded baseline badge and responsive schedule grid", () => {
    const goalWithLongBaseline: LearningGoalDTO = {
      ...sampleGoalPending,
      baselineStatus: "recorded",
      baselineValue:
        "Currently shooting auto mode with inconsistent white balance outdoors",
    };

    render(
      <NextIntlClientProvider locale="en" messages={{ Goals: enGoals }}>
        <LearningGoalsDashboard
          goals={[goalWithLongBaseline]}
          studySchedule={sampleSchedule}
          entitlement={proEntitlement}
          locale="en"
        />
      </NextIntlClientProvider>,
    );

    const baselineBadge = screen.getByText(
      "Currently shooting auto mode with inconsistent white balance outdoors",
    );
    expect(baselineBadge.className).toContain("whitespace-normal");
    expect(baselineBadge.className).toContain("break-words");

    const scheduleList = screen.getByText("60min").closest("dl");
    expect(scheduleList?.className).toContain("grid-cols-2");
    expect(scheduleList?.className).toContain("sm:grid-cols-4");
    expect(scheduleList?.className).toContain("lg:grid-cols-7");
  });

  it("allows active Pro subscribers to edit targetDate and shared Study Schedule with feasibility warning", async () => {
    const nextTargetDate = "2027-09-01";
    mockUpdateLearningGoalAction.mockResolvedValueOnce({
      ok: true,
      goal: { ...sampleGoalPending, targetDate: nextTargetDate },
      studySchedule: {
        ...sampleSchedule,
        mondayMinutes: 90,
        weeklyMinutes: 330,
      },
    });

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

    fireEvent.click(
      screen.getByRole("button", {
        name: "Edit Build a 10-portrait natural light portfolio",
      }),
    );

    expect(await screen.findByText("Edit Learning Goal")).toBeTruthy();

    const targetDateInput = screen.getByLabelText(
      "Target date",
    ) as HTMLInputElement;
    expect(targetDateInput.value).toBe("2027-06-15");

    const mondayInput = screen.getByLabelText("Mon") as HTMLInputElement;
    expect(mondayInput.value).toBe("45");

    const tightDate = new Date(Date.now() + 7 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    fireEvent.change(targetDateInput, { target: { value: tightDate } });
    expect(screen.getByText("Timeline may be too tight")).toBeTruthy();

    fireEvent.change(targetDateInput, { target: { value: nextTargetDate } });
    fireEvent.change(mondayInput, { target: { value: "90" } });

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(mockUpdateLearningGoalAction).toHaveBeenCalledWith({
        goalId: "goal_1",
        targetDate: nextTargetDate,
        studySchedule: {
          timezone: "America/Sao_Paulo",
          mondayMinutes: 90,
          tuesdayMinutes: 45,
          wednesdayMinutes: 45,
          thursdayMinutes: 45,
          fridayMinutes: 45,
          saturdayMinutes: 60,
          sundayMinutes: 0,
        },
      });
    });

    expect(mockToastAdd).toHaveBeenCalledWith({
      type: "success",
      title: "Learning Goal updated.",
    });
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(screen.queryByText("Edit Learning Goal")).toBeNull();
    });
  });

  it("allows active Pro subscribers to confirm and delete a goal while noting shared Study Schedule preservation", async () => {
    mockDeleteLearningGoalAction.mockResolvedValueOnce({
      ok: true,
      deletedGoalId: "goal_1",
    });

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

    fireEvent.click(
      screen.getByRole("button", {
        name: "Delete Build a 10-portrait natural light portfolio",
      }),
    );

    expect(await screen.findByText("Delete Learning Goal?")).toBeTruthy();
    expect(
      screen.getByText(/shared Study Schedule will be preserved/i),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Delete goal" }));

    await waitFor(() => {
      expect(mockDeleteLearningGoalAction).toHaveBeenCalledWith({
        goalId: "goal_1",
      });
    });

    expect(mockToastAdd).toHaveBeenCalledWith({
      type: "success",
      title: "Learning Goal deleted.",
    });
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(screen.queryByText("Delete Learning Goal?")).toBeNull();
    });
  });

  it("surfaces FORBIDDEN error inside Delete dialog with /billing CTA", async () => {
    mockDeleteLearningGoalAction.mockResolvedValueOnce({
      ok: false,
      errorCode: "FORBIDDEN",
    });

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

    fireEvent.click(
      screen.getByRole("button", {
        name: "Delete Build a 10-portrait natural light portfolio",
      }),
    );

    fireEvent.click(await screen.findByRole("button", { name: "Delete goal" }));

    expect(
      await screen.findByText(
        "An active Pro Subscription is required to update or delete Learning Goals.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText("Upgrade in Billing").closest("a")?.getAttribute("href"),
    ).toBe("/billing");
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it("renders empty state for Pro user with 0 goals and links to /goals?new=1", () => {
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
    ).toBe("/goals?new=1");
    expect(
      screen.getByText("Nenhuma Agenda de estudos configurada"),
    ).toBeTruthy();
  });

  it("renders empty state for free user with a /billing CTA", () => {
    render(
      <NextIntlClientProvider locale="en" messages={{ Goals: enGoals }}>
        <LearningGoalsDashboard
          goals={[]}
          studySchedule={null}
          entitlement={freeEntitlement}
          locale="en"
        />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText("No Learning Goals yet")).toBeTruthy();
    expect(
      screen
        .getByText("Upgrade to create a goal")
        .closest("a")
        ?.getAttribute("href"),
    ).toBe("/billing");
  });

  it("renders compact Diagnostic brief chips only when diagnosticContext is populated and allows editing or clearing it", async () => {
    const goalWithBrief: LearningGoalDTO = {
      ...sampleGoalPending,
      diagnosticContext: {
        toolsOrStack: ["Mirrorless camera", "50mm lens"],
        blockers: ["Harsh midday shadows"],
        studyPreferences: ["Outdoor drills"],
        constraints: ["Mornings only"],
        notes: "Focus on natural window light first",
      },
    };

    mockUpdateLearningGoalAction
      .mockResolvedValueOnce({
        ok: true,
        goal: {
          ...goalWithBrief,
          diagnosticContext: {
            toolsOrStack: ["Mirrorless camera", "Reflector"],
            blockers: ["Harsh midday shadows"],
            studyPreferences: ["Outdoor drills"],
            constraints: ["Mornings only"],
            notes: "Updated note",
          },
        },
        studySchedule: sampleSchedule,
      })
      .mockResolvedValueOnce({
        ok: true,
        goal: {
          ...goalWithBrief,
          diagnosticContext: null,
        },
        studySchedule: sampleSchedule,
      });

    const { rerender } = render(
      <NextIntlClientProvider locale="en" messages={{ Goals: enGoals }}>
        <LearningGoalsDashboard
          goals={[sampleGoalPending]}
          studySchedule={sampleSchedule}
          entitlement={proEntitlement}
          locale="en"
        />
      </NextIntlClientProvider>,
    );

    expect(screen.queryByText(enGoals.brief.title)).toBeNull();

    rerender(
      <NextIntlClientProvider locale="en" messages={{ Goals: enGoals }}>
        <LearningGoalsDashboard
          goals={[goalWithBrief]}
          studySchedule={sampleSchedule}
          entitlement={proEntitlement}
          locale="en"
        />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText(enGoals.brief.title)).toBeTruthy();
    expect(screen.getByText("Mirrorless camera")).toBeTruthy();
    expect(screen.getByText("Harsh midday shadows")).toBeTruthy();
    expect(
      screen.getByText("Focus on natural window light first"),
    ).toBeTruthy();

    // Open Edit dialog, expand Diagnostic brief, edit tools & notes, and save
    fireEvent.click(
      screen.getByRole("button", {
        name: "Edit Build a 10-portrait natural light portfolio",
      }),
    );

    expect(await screen.findByText("Edit Learning Goal")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Diagnostic brief/i }));

    fireEvent.change(
      screen.getByLabelText(enGoals.brief.fields.toolsOrStack.label),
      { target: { value: "Mirrorless camera, Reflector" } },
    );
    fireEvent.change(screen.getByLabelText(enGoals.brief.fields.notes.label), {
      target: { value: "Updated note" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(mockUpdateLearningGoalAction).toHaveBeenNthCalledWith(1, {
        goalId: "goal_1",
        targetDate: "2027-06-15",
        studySchedule: {
          timezone: "America/Sao_Paulo",
          mondayMinutes: 45,
          tuesdayMinutes: 45,
          wednesdayMinutes: 45,
          thursdayMinutes: 45,
          fridayMinutes: 45,
          saturdayMinutes: 60,
          sundayMinutes: 0,
        },
        diagnosticContext: {
          toolsOrStack: ["Mirrorless camera", "Reflector"],
          blockers: ["Harsh midday shadows"],
          studyPreferences: ["Outdoor drills"],
          constraints: ["Mornings only"],
          notes: "Updated note",
        },
      });
    });

    await waitFor(() => {
      expect(screen.queryByText("Edit Learning Goal")).toBeNull();
    });

    // Re-open Edit dialog and clear Diagnostic brief completely -> sends diagnosticContext: null
    fireEvent.click(
      screen.getByRole("button", {
        name: "Edit Build a 10-portrait natural light portfolio",
      }),
    );
    expect(await screen.findByText("Edit Learning Goal")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Diagnostic brief/i }));
    fireEvent.click(
      screen.getByRole("button", { name: enGoals.brief.clearButton }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(mockUpdateLearningGoalAction).toHaveBeenNthCalledWith(2, {
        goalId: "goal_1",
        targetDate: "2027-06-15",
        studySchedule: {
          timezone: "America/Sao_Paulo",
          mondayMinutes: 45,
          tuesdayMinutes: 45,
          wednesdayMinutes: 45,
          thursdayMinutes: 45,
          fridayMinutes: 45,
          saturdayMinutes: 60,
          sundayMinutes: 0,
        },
        diagnosticContext: null,
      });
    });
  });
});
