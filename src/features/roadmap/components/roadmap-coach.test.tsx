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
const copy = vi.fn();
const save = vi.fn();
const mastery = vi.fn();
const refresh = vi.fn();
const fetchMock = vi.fn();

vi.mock("@/features/roadmap/server/roadmap.actions", () => ({
  generateRoadmapAction: (...args: unknown[]) => generate(...args),
  approveRoadmapAction: (...args: unknown[]) => approve(...args),
  copyActiveRoadmapAction: (...args: unknown[]) => copy(...args),
  saveRoadmapProposalAction: (...args: unknown[]) => save(...args),
  setMasteredTopicAction: (...args: unknown[]) => mastery(...args),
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

import { buildRoadmapGraph } from "./roadmap-map-graph";
import { RoadmapWorkspace } from "./roadmap-workspace";

const schedule: StudyScheduleDTO = {
  id: "schedule-1",
  userId: "user-1",
  timezone: "America/Sao_Paulo",
  mondayMinutes: 60,
  tuesdayMinutes: 45,
  wednesdayMinutes: 60,
  thursdayMinutes: 60,
  fridayMinutes: 60,
  saturdayMinutes: 0,
  sundayMinutes: 0,
  weeklyMinutes: 285,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const activeRoadmap: RoadmapProposalDTO = {
  id: "active-1",
  goalId: "goal-1",
  status: "completed",
  isActive: true,
  weekStart: "2026-12-07",
  timezone: "America/Sao_Paulo",
  pedagogicalSummary: "Build transactional backend skills step by step.",
  milestones: [
    {
      id: "m-active-1",
      title: "Schema & Transactions",
      description: "Design relational schemas",
      targetDate: "2027-02-01",
      estimatedHours: 8,
      topics: ["SQL Transactions"],
    },
  ],
  challenges: [
    {
      id: "c-active-1",
      milestoneId: "m-active-1",
      title: "Monday heavy query drill",
      date: "2026-12-07",
      durationMinutes: 60,
      instructions: "Implement multi-step transactional updates.",
      completionCriterion: "All SQL checks pass.",
    },
    {
      id: "c-active-2",
      milestoneId: "m-active-1",
      title: "Thursday concurrency review",
      date: "2026-12-10",
      durationMinutes: 45,
      instructions: "Review lock behavior under load.",
      completionCriterion: "Zero race conditions.",
    },
  ],
};

const clonedDraft: RoadmapProposalDTO = {
  id: "draft-cloned-1",
  goalId: "goal-1",
  parentProposalId: "active-1",
  status: "completed",
  isActive: false,
  weekStart: "2026-12-07",
  timezone: "America/Sao_Paulo",
  pedagogicalSummary: "Build transactional backend skills step by step.",
  milestones: [
    {
      id: "m-draft-1",
      title: "Schema & Transactions",
      description: "Design relational schemas",
      targetDate: "2027-02-01",
      estimatedHours: 8,
      topics: ["SQL Transactions"],
    },
  ],
  challenges: [
    {
      id: "c-draft-1",
      milestoneId: "m-draft-1",
      title: "Monday heavy query drill",
      date: "2026-12-07",
      durationMinutes: 60,
      instructions: "Implement multi-step transactional updates.",
      completionCriterion: "All SQL checks pass.",
    },
    {
      id: "c-draft-2",
      milestoneId: "m-draft-1",
      title: "Thursday concurrency review",
      date: "2026-12-10",
      durationMinutes: 45,
      instructions: "Review lock behavior under load.",
      completionCriterion: "Zero race conditions.",
    },
  ],
};

function renderWorkspace(
  props: Partial<React.ComponentProps<typeof RoadmapWorkspace>> = {},
  locale: "en" | "pt-BR" = "en",
) {
  const messages = locale === "en" ? { Goals: enGoals } : { Goals: ptBrGoals };
  return render(
    <NextIntlClientProvider locale={locale} messages={messages}>
      <RoadmapWorkspace
        goalId="goal-1"
        goalTitle="Master PostgreSQL"
        goalTargetDate="2027-06-01"
        locale={locale}
        proposal={activeRoadmap}
        proposals={[activeRoadmap]}
        activeRoadmap={activeRoadmap}
        schedule={schedule}
        localToday="2026-12-07"
        isPro
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

describe("Roadmap Coach synchronous adjustments and preview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem("goalpilot.roadmap.view", "list");
    setViewportWidth(1280);
    vi.stubGlobal("fetch", fetchMock);
  });

  it("auto-clones an active roadmap, highlights changed nodes in amber, supports Discard, and preserves the active roadmap", async () => {
    const proposedContent = {
      ...clonedDraft,
      challenges: [
        clonedDraft.challenges[0],
        {
          ...clonedDraft.challenges[1],
          title: "Thursday light lock check",
          durationMinutes: 20,
        },
      ],
    };

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          reply: "Shortened Thursday to 20 min.",
          changeSummary: "Reduced Thursday concurrency review from 45m to 20m.",
          changedNodeIds: ["c-draft-2"],
          proposedContent,
          draftProposal: clonedDraft,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    renderWorkspace();

    const coachInput = screen.getByLabelText("Adjust roadmap with Coach");
    fireEvent.change(coachInput, {
      target: { value: "Make Thursday lighter (20 min)" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Propose adjustment" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/goals/goal-1/roadmap/coach");
    const body = JSON.parse(String(init?.body));
    expect(body).toMatchObject({
      proposalId: "active-1",
      prompt: "Make Thursday lighter (20 min)",
      scope: { kind: "week" },
      history: [],
      locale: "en",
    });

    // Transitions smoothly to cloned Proposal 1 while keeping Active roadmap untouched
    const proposalBtn = await screen.findByRole("button", {
      name: "Proposal 1",
    });
    expect(proposalBtn.getAttribute("aria-pressed")).toBe("true");
    const activeBtn = screen.getByRole("button", { name: "Active roadmap" });
    expect(activeBtn.getAttribute("aria-pressed")).toBe("false");

    // Preview banner and session Coach History card appear
    const previewBanner = screen.getByRole("region", {
      name: "Preview of Coach’s suggested adjustment",
    });
    expect(
      within(previewBanner).getByText("Shortened Thursday to 20 min."),
    ).toBeTruthy();
    expect(
      within(previewBanner).getByText(
        "Reduced Thursday concurrency review from 45m to 20m.",
      ),
    ).toBeTruthy();

    const sidebar = screen.getByRole("complementary", {
      name: "This week’s load",
    });
    expect(
      within(sidebar).getByText("Make Thursday lighter (20 min)"),
    ).toBeTruthy();
    expect(
      within(sidebar).getByText("Shortened Thursday to 20 min."),
    ).toBeTruthy();

    // Changed node is highlighted in amber in the List view
    const highlightedChallenge = screen.getByRole("button", {
      name: "View details: Thursday light lock check",
    });
    expect(highlightedChallenge.getAttribute("data-highlighted")).toBe("true");
    expect(highlightedChallenge.className).toContain("border-amber-500");

    // Discard clears preview cleanly without saving and restores pre-preview draft title
    fireEvent.click(
      within(previewBanner).getByRole("button", { name: "Discard" }),
    );
    expect(
      screen.queryByRole("region", {
        name: "Preview of Coach’s suggested adjustment",
      }),
    ).toBeNull();
    expect(save).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", {
        name: "View details: Thursday concurrency review",
      }),
    ).toBeTruthy();

    // Active roadmap still holds original untouched challenges
    fireEvent.click(activeBtn);
    expect(
      screen.getByRole("button", {
        name: "View details: Thursday concurrency review",
      }),
    ).toBeTruthy();
  });

  it("applies preview to draft (hasUnsavedChanges), guards unsaved navigation, and persists on Save changes", async () => {
    save.mockResolvedValue({ ok: true });
    const draftOnly = clonedDraft;
    const proposedContent = {
      ...draftOnly,
      challenges: [
        {
          ...draftOnly.challenges[0],
          title: "Focused SQL drill (25m)",
          durationMinutes: 25,
        },
        draftOnly.challenges[1],
      ],
    };

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          reply: "Condensed Monday's drill into 25 minutes.",
          changeSummary: "Updated Monday drill to 25m.",
          changedNodeIds: ["c-draft-1"],
          proposedContent,
          draftProposal: null,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    renderWorkspace({
      proposal: draftOnly,
      proposals: [activeRoadmap, draftOnly],
    });

    // Switch to draft Proposal 1 and open Focused Study View on c-draft-1
    fireEvent.click(screen.getByRole("button", { name: "Proposal 1" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: "View details: Monday heavy query drill",
      }),
    );

    const focusedInput = screen.getByLabelText("Adjust this lesson with Coach");
    fireEvent.change(focusedInput, { target: { value: "Fit this in 25 min" } });
    fireEvent.click(screen.getByRole("button", { name: "Propose adjustment" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    const [, init] = fetchMock.mock.calls[0];
    expect(JSON.parse(String(init?.body)).scope).toEqual({
      kind: "challenge",
      id: "c-draft-1",
    });

    // Focused Study View & Week Sessions Rail show amber highlight in preview
    const studyView = screen.getByRole("region", { name: "Details" });
    expect(within(studyView).getByText("Adjusted in preview")).toBeTruthy();
    const highlightedRailBtn = within(studyView)
      .getAllByRole("button")
      .find((btn) => btn.getAttribute("data-highlighted") === "true");
    expect(highlightedRailBtn).toBeTruthy();
    expect(highlightedRailBtn?.className).toContain("border-amber-500");

    // Apply to draft -> marks unsaved changes WITHOUT saving to DB yet
    fireEvent.click(screen.getByRole("button", { name: "Apply to draft" }));
    expect(save).not.toHaveBeenCalled();
    expect(
      screen.getByText(
        "Coach changes applied to draft. Save changes or approve to keep them.",
      ),
    ).toBeTruthy();

    // Clicking Approve before saving triggers UnsavedDialog guard
    const sidebar = screen.getByRole("complementary", {
      name: "This week’s load",
    });
    fireEvent.click(
      within(sidebar).getByRole("button", { name: "Approve roadmap" }),
    );
    const unsavedDialog = await screen.findByRole("alertdialog");
    fireEvent.click(
      within(unsavedDialog).getByRole("button", { name: "Continue editing" }),
    );

    // Clicking Save changes in the unsaved draft bar persists proposedContent to DB
    const unsavedStatus = screen.getByRole("status");
    fireEvent.click(
      within(unsavedStatus).getByRole("button", { name: "Save changes" }),
    );

    await waitFor(() =>
      expect(save).toHaveBeenCalledWith({
        goalId: "goal-1",
        proposalId: "draft-cloned-1",
        content: expect.objectContaining({
          challenges: expect.arrayContaining([
            expect.objectContaining({
              id: "c-draft-1",
              title: "Focused SQL drill (25m)",
              durationMinutes: 25,
            }),
          ]),
        }),
      }),
    );

    await waitFor(() =>
      expect(
        screen.queryByText(
          "Coach changes applied to draft. Save changes or approve to keep them.",
        ),
      ).toBeNull(),
    );
  });

  it("highlights changed milestones and challenges on the React Flow graph", () => {
    const { nodes } = buildRoadmapGraph({
      milestones: clonedDraft.milestones,
      challenges: clonedDraft.challenges,
      expanded: ["m-draft-1"],
      goalTitle: "Master PostgreSQL",
      goalTargetDate: "2027-06-01",
      locale: "en",
      highlightedNodeIds: ["m-draft-1", "c-draft-2"],
      labels: {
        goalBadge: "Goal",
        milestoneNumberLabel: (n) => `Milestone ${n}`,
        estimatedHoursLabel: (h) => `~${h}h`,
        topicsCountLabel: (c) => `${c} topics`,
        challengesCountLabel: (c) => `${c} challenges`,
        expandLabel: "Show",
        collapseLabel: "Hide",
        expandForLabel: (t) => `Show ${t}`,
        collapseForLabel: (t) => `Hide ${t}`,
        noChallengesLabel: "None",
        durationLabel: (m) => `${m} min`,
        viewDetailsLabel: (t) => `View details: ${t}`,
        referenceBadgeLabel: "Reference",
        stepsCountLabel: (c) => `${c} steps`,
        resourcesCountLabel: (c) => `${c} sources`,
      },
      onToggleExpand: () => {},
    });

    const milestoneNode = nodes.find((n) => n.id === "milestone-m-draft-1");
    const challenge1Node = nodes.find((n) => n.id === "challenge-c-draft-1");
    const challenge2Node = nodes.find((n) => n.id === "challenge-c-draft-2");
    expect(milestoneNode?.data).toMatchObject({ highlighted: true });
    expect(challenge1Node?.data).toMatchObject({ highlighted: false });
    expect(challenge2Node?.data).toMatchObject({ highlighted: true });
  });

  it("surfaces clean inline errors (422 capacity, 503 unavailable) and preserves user prompt", async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ok: false, errorCode: "CAPACITY_EXCEEDED" }),
          { status: 422, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ok: false, errorCode: "AI_UNAVAILABLE" }),
          { status: 503, headers: { "content-type": "application/json" } },
        ),
      );

    renderWorkspace({
      proposal: clonedDraft,
      proposals: [clonedDraft],
      activeRoadmap: null,
    });

    const coachInput = screen.getByLabelText("Adjust roadmap with Coach");
    fireEvent.change(coachInput, {
      target: { value: "Add a 90 minute session on Monday" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Propose adjustment" }));

    const capacityAlert = await screen.findByRole("alert");
    expect(capacityAlert.textContent).toContain(
      "exceeds your remaining daily study capacity",
    );
    expect((coachInput as HTMLInputElement).value).toBe(
      "Add a 90 minute session on Monday",
    );

    fireEvent.click(screen.getByRole("button", { name: "Propose adjustment" }));
    const unavailableAlert = await screen.findByRole("alert");
    expect(unavailableAlert.textContent).toContain("temporarily unavailable");
  });

  it("guards Coach input when read-only (non-Pro) or while a proposal generation is pending", () => {
    const { rerender } = renderWorkspace({ isPro: false });
    const nonProInput = screen.getByLabelText("Adjust roadmap with Coach");
    expect((nonProInput as HTMLInputElement).disabled).toBe(true);
    expect(
      screen.getByText(
        "An active Pro subscription is required to adjust your roadmap with the Coach.",
      ),
    ).toBeTruthy();

    const pendingGeneration: RoadmapProposalDTO = {
      ...clonedDraft,
      id: "gen-pending-1",
      status: "pending",
    };
    const messages = { Goals: enGoals };
    rerender(
      <NextIntlClientProvider locale="en" messages={messages}>
        <RoadmapWorkspace
          goalId="goal-1"
          goalTitle="Master PostgreSQL"
          goalTargetDate="2027-06-01"
          locale="en"
          proposal={pendingGeneration}
          proposals={[activeRoadmap, pendingGeneration]}
          activeRoadmap={activeRoadmap}
          schedule={schedule}
          localToday="2026-12-07"
          isPro
        />
      </NextIntlClientProvider>,
    );

    const pendingInput = screen.getByLabelText("Adjust roadmap with Coach");
    expect((pendingInput as HTMLInputElement).disabled).toBe(true);
    expect(
      screen.getByText(
        "Wait for the current roadmap generation to finish before requesting Coach adjustments.",
      ),
    ).toBeTruthy();
  });
});
