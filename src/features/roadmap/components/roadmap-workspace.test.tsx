import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import enGoals from "../../../../messages/en/goals.json";
import ptBrGoals from "../../../../messages/pt-BR/goals.json";
import type { StudyScheduleDTO } from "@/features/goals/goals.schemas";
import type { RoadmapProposalDTO } from "@/features/roadmap/roadmap.schemas";

const generate = vi.fn();
const refresh = vi.fn();
vi.mock("@/features/roadmap/server/roadmap.actions", () => ({
  generateRoadmapAction: (...args: unknown[]) => generate(...args),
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
const proposal: RoadmapProposalDTO = {
  id: "proposal-1",
  goalId: "goal-1",
  status: "completed",
  weekStart: "2026-12-07",
  timezone: "America/Sao_Paulo",
  milestones: [
    {
      id: "milestone-1",
      title: "Tell a story",
      description: "Present your work",
      targetDate: "2027-06-01",
      topics: ["Speaking"],
    },
  ],
  challenges: [
    {
      id: "challenge-1",
      milestoneId: "milestone-1",
      title: "Record an introduction",
      date: "2026-12-07",
      durationMinutes: 45,
      instructions: "Record two minutes",
      completionCriterion: "Complete the recording",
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
        locale={locale}
        proposal={null}
        schedule={schedule}
        localToday="2026-12-07"
        isPro
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

describe("RoadmapWorkspace", () => {
  beforeEach(() => {
    generate.mockReset();
    refresh.mockReset();
  });

  it("starts generation and refreshes the persisted status", async () => {
    generate.mockResolvedValue({ ok: true });
    show();
    fireEvent.click(screen.getByRole("button", { name: "Generate roadmap" }));
    await waitFor(() =>
      expect(generate).toHaveBeenCalledWith({ goalId: "goal-1", locale: "en" }),
    );
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("shows a recoverable generation error", async () => {
    generate.mockResolvedValue({ ok: false, errorCode: "GENERIC" });
    show();
    fireEvent.click(screen.getByRole("button", { name: "Generate roadmap" }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "could not be started",
    );
    expect(
      (
        screen.getByRole("button", {
          name: "Generate roadmap",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });

  it.each(["en", "pt-BR"] as const)(
    "shows persisted milestones and weekly load in %s",
    (locale) => {
      show({ proposal }, locale);
      expect(screen.getByText("Tell a story")).toBeTruthy();
      expect(screen.getByText("Record an introduction")).toBeTruthy();
      expect(screen.getByText("Complete the recording")).toBeTruthy();
      expect(screen.getByText(/45 min.*180 min/)).toBeTruthy();
    },
  );

  it("compares remaining challenges to the available time remaining on the local Sunday", () => {
    show(
      { proposal: { ...proposal, challenges: [] }, localToday: "2026-12-13" },
      "pt-BR",
    );
    expect(
      screen.getByText(
        "0 min planejados · 0 min disponíveis no restante desta semana",
      ),
    ).toBeTruthy();
  });

  it("does not compare a past week's proposal to current availability", () => {
    show({ proposal, localToday: "2026-12-14" });
    expect(
      screen.getByText(
        "This proposal is from a different week; the availability shown is for the current week.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText("180 min available for the rest of this week"),
    ).toBeTruthy();
    expect(screen.queryByText(/45 min planned/)).toBeNull();
  });

  it("keeps the saved proposal readable without offering generation to a non-subscriber", () => {
    show({ proposal, isPro: false });
    expect(screen.getByText("Tell a story")).toBeTruthy();
    expect(screen.getByText("Read-only access")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Generate roadmap" }),
    ).toBeNull();
    expect(
      screen
        .getByRole("link", { name: "Manage subscription" })
        .getAttribute("href"),
    ).toBe("/billing");
  });

  it("shows pending and failure states and permits a retry", async () => {
    generate.mockResolvedValue({ ok: true });
    const { rerender } = show({
      proposal: {
        ...proposal,
        status: "pending",
        milestones: [],
        challenges: [],
      },
    });
    expect(screen.getByRole("status").textContent).toContain("background");
    rerender(
      <NextIntlClientProvider locale="en" messages={{ Goals: enGoals }}>
        <RoadmapWorkspace
          goalId="goal-1"
          locale="en"
          proposal={{
            ...proposal,
            status: "failed",
            milestones: [],
            challenges: [],
          }}
          schedule={schedule}
          localToday="2026-12-07"
          isPro
        />
      </NextIntlClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(generate).toHaveBeenCalledOnce());
  });
});
