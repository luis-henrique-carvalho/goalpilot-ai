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

class TestResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", TestResizeObserver);

function setViewportWidth(width: number) {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  });
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: width < 768,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
}

const generate = vi.fn();
const approve = vi.fn();
const completeSession = vi.fn();
const recordFinalProof = vi.fn();
const refresh = vi.fn();
vi.mock("@/features/roadmap/server/roadmap.actions", () => ({
  generateRoadmapAction: (...args: unknown[]) => generate(...args),
  approveRoadmapAction: (...args: unknown[]) => approve(...args),
  completeSessionAction: (...args: unknown[]) => completeSession(...args),
  recordFinalProofAction: (...args: unknown[]) => recordFinalProof(...args),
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
  isActive: false,
  weekStart: "2026-12-07",
  timezone: "America/Sao_Paulo",
  progressDayIndex: 0,
  finalProofTaken: false,
  finalProofScore: null,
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
        goalTargetDate="2027-06-30"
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

function getDesktopSidebar() {
  return screen.getByRole("complementary", { name: "This week’s load" });
}

describe("RoadmapWorkspace", () => {
  beforeEach(() => {
    setViewportWidth(1280);
    localStorage.setItem("goalpilot.roadmap.view", "list");
    generate.mockReset();
    approve.mockReset();
    completeSession.mockReset();
    recordFinalProof.mockReset();
    refresh.mockReset();
  });

  it("opens active roadmap nodes in read-only focused study view with immutable hint", () => {
    const active = { ...proposal, id: "active-1", isActive: true };
    show({ proposal: active, activeRoadmap: active });
    fireEvent.click(
      screen.getByRole("button", { name: "View details: Tell a story" }),
    );
    expect(screen.queryByRole("dialog", { name: "Details" })).toBeNull();
    const studyView = screen.getByRole("region", { name: "Details" });
    expect(
      within(studyView).getByText(
        "The active roadmap cannot be edited directly. Create a change proposal to suggest adjustments.",
      ),
    ).toBeTruthy();
    expect(
      within(studyView).queryByRole("button", { name: "Edit milestone" }),
    ).toBeNull();
  });

  it("renders inline focused study view on mobile without dialog and keeps bottom Sheet for weekly load drawer", () => {
    setViewportWidth(390);
    show({ proposal });
    fireEvent.click(screen.getByRole("button", { name: "Load: 45/180 min" }));
    const budgetSheet = screen.getByRole("dialog", {
      name: "This week’s load",
    });
    expect(budgetSheet.getAttribute("data-side")).toBe("bottom");
    fireEvent.keyDown(budgetSheet, { key: "Escape" });

    fireEvent.click(
      screen.getByRole("button", { name: "View details: Tell a story" }),
    );
    expect(screen.queryByRole("dialog", { name: "Details" })).toBeNull();
    expect(screen.getByRole("region", { name: "Details" })).toBeTruthy();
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
    await waitFor(() => {
      expect(
        (
          screen.getByRole("button", {
            name: "Generate roadmap",
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(false);
    });
  });

  it.each(["en", "pt-BR"] as const)(
    "shows persisted milestones and weekly load in %s",
    (locale) => {
      show({ proposal }, locale);
      expect(screen.getByText("Tell a story")).toBeTruthy();
      expect(screen.getByText("Record an introduction")).toBeTruthy();
      expect(screen.getByText("45 / 180 min")).toBeTruthy();
      fireEvent.click(
        screen.getByRole("button", {
          name:
            locale === "en"
              ? "View details: Record an introduction"
              : "Ver detalhes: Record an introduction",
        }),
      );
      expect(screen.getByText("Complete the recording")).toBeTruthy();
    },
  );

  it("compares remaining challenges to the available time remaining on the local Sunday", () => {
    show(
      { proposal: { ...proposal, challenges: [] }, localToday: "2026-12-13" },
      "pt-BR",
    );
    expect(screen.getAllByText("0 / 0 min").length).toBeGreaterThan(0);
    expect(
      screen.getByText("Restam 0 min livres na sua semana após este roteiro."),
    ).toBeTruthy();
  });

  it("excludes availability after the goal deadline", () => {
    show({
      goalTargetDate: "2026-12-08",
      schedule: {
        ...schedule,
        mondayMinutes: 0,
        wednesdayMinutes: 0,
        fridayMinutes: 60,
        weeklyMinutes: 60,
      },
    });
    expect(screen.getAllByText("0 / 0 min").length).toBeGreaterThan(0);
    expect(
      screen.getByText("0 min remain free this week after this roadmap."),
    ).toBeTruthy();
  });

  it("does not compare a past week's proposal to current availability", () => {
    show({ proposal, localToday: "2026-12-14" });
    expect(
      screen.getByText(
        "This version is from an earlier week. The schedule below reflects the remaining days of the current week.",
      ),
    ).toBeTruthy();
    expect(screen.getByText("0 / 180 min")).toBeTruthy();
    expect(
      screen.getByText("180 min remain free this week after this roadmap."),
    ).toBeTruthy();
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

  it("approves a completed proposal and refreshes its persisted state", async () => {
    approve.mockResolvedValue({ ok: true });
    show({ proposal });
    fireEvent.click(
      within(getDesktopSidebar()).getByRole("button", {
        name: "Approve roadmap",
      }),
    );
    await waitFor(() =>
      expect(approve).toHaveBeenCalledWith({
        goalId: "goal-1",
        proposalId: "proposal-1",
      }),
    );
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("returns to the active version after approving a selected preview", async () => {
    approve.mockResolvedValue({ ok: true });
    const active = { ...proposal, id: "active", isActive: true };
    show({ proposal, activeRoadmap: active });
    fireEvent.click(screen.getByRole("button", { name: "Proposal 1" }));
    fireEvent.click(
      within(getDesktopSidebar()).getByRole("button", {
        name: "Approve roadmap",
      }),
    );
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(
      screen
        .getByRole("button", { name: "Active roadmap" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it.each([
    ["STALE_WEEK", "This proposal is from a previous week"],
    ["CAPACITY_EXCEEDED", "available study time"],
    ["INVALID_ROADMAP", "proposal is no longer valid"],
    ["FORBIDDEN", "active subscription"],
  ])("explains approval failure %s", async (code, message) => {
    approve.mockResolvedValue({ ok: false, errorCode: code });
    show({ proposal });
    fireEvent.click(
      within(getDesktopSidebar()).getByRole("button", {
        name: "Approve roadmap",
      }),
    );
    expect((await screen.findByRole("alert")).textContent).toContain(message);
  });

  it("explains capacity conflicts in Portuguese", async () => {
    approve.mockResolvedValue({ ok: false, errorCode: "CAPACITY_EXCEEDED" });
    show({ proposal }, "pt-BR");
    const ptSidebar = screen.getByRole("complementary", {
      name: "Carga desta semana",
    });
    fireEvent.click(
      within(ptSidebar).getByRole("button", { name: "Aprovar roteiro" }),
    );
    expect((await screen.findByRole("alert")).textContent).toContain(
      "tempo disponível de estudo",
    );
  });

  it("shows other goals’ commitments and subtracts them from the remaining availability", () => {
    show({
      proposal,
      otherGoalChallenges: [
        {
          id: "challenge-2",
          date: "2026-12-09",
          durationMinutes: 45,
          title: "Practice portrait",
          goalId: "goal-2",
          goalOutcome: "Learn photography",
        },
      ],
    });
    expect(screen.getByText("45 / 135 min")).toBeTruthy();
    expect(
      screen.getByText("90 min remain free this week after this roadmap."),
    ).toBeTruthy();
    expect(screen.getByText("Other goals this week")).toBeTruthy();
    expect(screen.getByText("Learn photography")).toBeTruthy();
  });

  it("shows the approved roadmap while a later proposal is processing and in read-only mode", () => {
    show({
      proposal: {
        ...proposal,
        id: "proposal-2",
        status: "pending",
        milestones: [],
        challenges: [],
      },
      activeRoadmap: { ...proposal, isActive: true },
      isPro: false,
    });
    expect(
      screen
        .getByRole("button", { name: "Active roadmap" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(screen.getByText("Tell a story")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("background");
    expect(
      screen.queryByRole("button", { name: "Approve roadmap" }),
    ).toBeNull();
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
          goalTargetDate="2027-06-30"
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

  it("hides editing and generate-another controls in read-only mode", () => {
    show({
      proposal,
      isPro: false,
    });
    expect(screen.queryByRole("button", { name: "Edit proposal" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Generate another proposal" }),
    ).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("switches from the saved list preference to the map and remembers the choice", () => {
    show({ proposal });
    expect(
      screen.getByRole("button", { name: "List" }).getAttribute("aria-pressed"),
    ).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Map" }));
    expect(
      screen.getByRole("button", { name: "Map" }).getAttribute("aria-pressed"),
    ).toBe("true");
    expect(localStorage.getItem("goalpilot.roadmap.view")).toBe("map");
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    expect(screen.getByText("Tell a story")).toBeTruthy();
  });

  it("switches views when browser storage is readable but rejects writes", () => {
    const setItem = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      });
    try {
      show({ proposal });
      fireEvent.click(screen.getByRole("button", { name: "Map" }));
      expect(
        screen
          .getByRole("button", { name: "Map" })
          .getAttribute("aria-pressed"),
      ).toBe("true");
    } finally {
      setItem.mockRestore();
    }
    fireEvent.click(screen.getByRole("button", { name: "List" }));
  });

  it("shows the active version first and changes to the selected preview", () => {
    const active = {
      ...proposal,
      id: "active",
      isActive: true,
      milestones: [{ ...proposal.milestones[0], title: "Active path" }],
    };
    show({ proposal, activeRoadmap: active });
    expect(screen.getByText("Active path")).toBeTruthy();
    expect(screen.queryByText("Tell a story")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Proposal 1" }));
    expect(screen.getByText("Tell a story")).toBeTruthy();
    expect(screen.queryByText("Active path")).toBeNull();
  });

  it("sorts and numbers milestones by targetDate in CompletedRoadmap", () => {
    const unsorted: RoadmapProposalDTO = {
      ...proposal,
      milestones: [
        {
          id: "m-late",
          title: "Later milestone",
          description: "Later",
          targetDate: "2027-06-01",
          topics: [],
        },
        {
          id: "m-early",
          title: "Earlier milestone",
          description: "Earlier",
          targetDate: "2027-02-01",
          topics: [],
        },
      ],
      challenges: [],
    };
    show({ proposal: unsorted });
    const headings = screen.getAllByRole("heading", { level: 3 });
    expect(headings.map((h) => h.textContent)).toEqual([
      expect.stringContaining("Earlier milestone"),
      expect.stringContaining("Later milestone"),
    ]);
    expect(screen.getByText("Milestone 1")).toBeTruthy();
    expect(screen.getByText("Milestone 2")).toBeTruthy();
  });

  it("renders View mode group, map region landmark, custom nodes, and opens focused study view from map click", async () => {
    const offsetWidthDesc = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "offsetWidth",
    );
    const offsetHeightDesc = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "offsetHeight",
    );
    const prevResizeObserver = globalThis.ResizeObserver;
    class FiringResizeObserver {
      private cb: ResizeObserverCallback;
      constructor(cb: ResizeObserverCallback) {
        this.cb = cb;
      }
      observe(target: Element) {
        queueMicrotask(() =>
          this.cb(
            [
              {
                target,
                contentRect: { width: 800, height: 600 } as DOMRectReadOnly,
              } as ResizeObserverEntry,
            ],
            this as unknown as ResizeObserver,
          ),
        );
      }
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal("ResizeObserver", FiringResizeObserver);
    Object.defineProperties(HTMLElement.prototype, {
      offsetWidth: { configurable: true, value: 800 },
      offsetHeight: { configurable: true, value: 600 },
    });
    try {
      localStorage.setItem("goalpilot.roadmap.view", "map");
      const mixed: RoadmapProposalDTO = {
        ...proposal,
        milestones: [
          {
            id: "m-with",
            title: "Has challenge",
            description: "Desc 1",
            targetDate: "2027-02-01",
            topics: [],
          },
          {
            id: "m-empty",
            title: "Empty milestone",
            description: "Desc 2",
            targetDate: "2027-04-01",
            topics: [],
          },
        ],
        challenges: [
          {
            ...proposal.challenges[0],
            milestoneId: "m-with",
          },
        ],
      };
      show({ proposal: mixed });
      expect(screen.getByRole("group", { name: "View mode" })).toBeTruthy();
      expect(
        screen.getByRole("region", { name: "Learning roadmap map" }),
      ).toBeTruthy();
      const expandButton = await screen.findByRole("button", {
        name: "Show challenges for Has challenge",
      });
      expect(expandButton).toBeTruthy();
      expect(
        screen.queryByRole("button", {
          name: "Show challenges for Empty milestone",
        }),
      ).toBeNull();
      expect(
        screen.getByText("No challenges are scheduled for this week."),
      ).toBeTruthy();

      fireEvent.click(expandButton);
      const challengeBtn = await screen.findByRole("button", {
        name: "View details: Record an introduction",
      });
      fireEvent.click(challengeBtn);
      const studyView = await screen.findByRole("region", { name: "Details" });
      expect(
        within(studyView).getByRole("heading", {
          name: "Record an introduction",
        }),
      ).toBeTruthy();
    } finally {
      vi.stubGlobal("ResizeObserver", prevResizeObserver);
      if (offsetWidthDesc)
        Object.defineProperty(
          HTMLElement.prototype,
          "offsetWidth",
          offsetWidthDesc,
        );
      if (offsetHeightDesc)
        Object.defineProperty(
          HTMLElement.prototype,
          "offsetHeight",
          offsetHeightDesc,
        );
    }
  });

  it("shows over-capacity explainer for single-day conflicts even when total netRemaining is positive", () => {
    show({
      proposal: {
        ...proposal,
        challenges: [{ ...proposal.challenges[0], durationMinutes: 90 }],
      },
    });
    expect(screen.getByText("Exceeds schedule")).toBeTruthy();
    expect(
      screen.getByText(
        "Exceeds your free schedule by 30 min. Adjust a challenge or schedule.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/remain free this week/)).toBeNull();
  });
});
