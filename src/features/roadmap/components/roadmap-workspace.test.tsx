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
    copy.mockReset();
    save.mockReset();
    mastery.mockReset();
    refresh.mockReset();
  });

  it("edits a milestone in its details modal without altering the active roadmap", async () => {
    save.mockResolvedValue({ ok: true });
    show({ proposal });
    fireEvent.click(
      screen.getByRole("button", { name: "View details: Tell a story" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Edit milestone" }));
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "A new milestone" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({
          goalId: "goal-1",
          proposalId: "proposal-1",
          content: expect.objectContaining({
            milestones: [expect.objectContaining({ title: "A new milestone" })],
          }),
        }),
      ),
    );
  });

  it("protects unsaved node edits when closing the modal and switching views", async () => {
    save.mockResolvedValue({ ok: true });
    show({ proposal });
    fireEvent.click(
      screen.getByRole("button", { name: "View details: Tell a story" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Edit milestone" }));
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Unsaved" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(await screen.findByText("Unsaved changes")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continue editing" }));
    expect((screen.getByLabelText("Title") as HTMLInputElement).value).toBe(
      "Unsaved",
    );
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Discard changes" }),
    );
    expect(screen.queryByRole("dialog", { name: "Details" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Map" }));
    expect(
      screen.getByRole("button", { name: "Map" }).getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("confirms challenge removal and saves the modified draft", async () => {
    save.mockResolvedValue({ ok: true });
    show({ proposal });
    fireEvent.click(
      screen.getByRole("button", {
        name: "View details: Record an introduction",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(await screen.findByText("Remove challenge?")).toBeTruthy();
    const dialog = screen.getByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove" }));
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({
          content: expect.objectContaining({ challenges: [] }),
        }),
      ),
    );
  });

  it("opens active roadmap nodes in read-only focused study view with mastery toggle and immutable hint", async () => {
    mastery.mockResolvedValue({ ok: true });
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
    fireEvent.click(
      within(studyView).getByRole("checkbox", {
        name: /Speaking.*Already mastered/,
      }),
    );
    await waitFor(() =>
      expect(mastery).toHaveBeenCalledWith({
        goalId: "goal-1",
        topic: "Speaking",
        mastered: true,
      }),
    );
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

  it("keeps saved values when switching nodes before refresh", async () => {
    save.mockResolvedValue({ ok: true });
    show({ proposal });
    fireEvent.click(
      screen.getByRole("button", { name: "View details: Tell a story" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Edit milestone" }));
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Saved title" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Save changes",
      }),
    );
    await waitFor(() => expect(save).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.queryByRole("region", { name: "Details" })).toBeNull(),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "View details: Saved title" }),
    );
    const details = await screen.findByRole("region", {
      name: "Details",
    });
    expect(
      within(details).getByRole("heading", { name: "Saved title" }),
    ).toBeTruthy();
  });

  it("adds a challenge linked to the selected milestone", async () => {
    save.mockResolvedValue({ ok: true });
    show({ proposal });
    fireEvent.click(
      screen.getByRole("button", { name: "View details: Tell a story" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Add challenge" }));
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "New practice" },
    });
    fireEvent.change(screen.getByLabelText("Instructions"), {
      target: { value: "Practice it" },
    });
    fireEvent.change(screen.getByLabelText("Completion criterion"), {
      target: { value: "Done well" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({
          content: expect.objectContaining({
            challenges: expect.arrayContaining([
              expect.objectContaining({
                title: "New practice",
                milestoneId: "milestone-1",
              }),
            ]),
          }),
        }),
      ),
    );
  });

  it("does not restore a removed challenge when another node is saved before refresh", async () => {
    save.mockResolvedValue({ ok: true });
    show({ proposal });
    fireEvent.click(
      screen.getByRole("button", {
        name: "View details: Record an introduction",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Remove",
      }),
    );
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    fireEvent.click(
      screen.getByRole("button", { name: "View details: Tell a story" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Edit milestone" }));
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Updated" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect(save.mock.calls[1][0].content.challenges).toEqual([]);
  });

  it("keeps changes saved in the full editor when editing a node before refresh", async () => {
    save.mockResolvedValue({ ok: true });
    show({ proposal });
    fireEvent.click(
      within(getDesktopSidebar()).getByRole("button", {
        name: "Edit proposal",
      }),
    );
    fireEvent.change(
      screen.getByLabelText("Title", {
        selector: "input#milestone-title-milestone-1",
      }),
      { target: { value: "Full editor update" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    fireEvent.click(
      screen.getByRole("button", {
        name: "View details: Full editor update",
      }),
    );
    const details = await screen.findByRole("region", {
      name: "Details",
    });
    expect(
      within(details).getByRole("heading", { name: "Full editor update" }),
    ).toBeTruthy();
  });

  it("opens the full editor with values just saved from a panel", async () => {
    save.mockResolvedValue({ ok: true });
    show({ proposal });
    fireEvent.click(
      screen.getByRole("button", { name: "View details: Tell a story" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Edit milestone" }));
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Panel update" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: "Back to List" }));
    await waitFor(() =>
      expect(
        (
          within(getDesktopSidebar()).getByRole("button", {
            name: "Edit proposal",
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(false),
    );
    fireEvent.click(
      within(getDesktopSidebar()).getByRole("button", {
        name: "Edit proposal",
      }),
    );
    expect(
      (
        screen.getByLabelText("Title", {
          selector: "input#milestone-title-milestone-1",
        }) as HTMLInputElement
      ).value,
    ).toBe("Panel update");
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

  it.each(["en", "pt-BR"] as const)(
    "copies an active roadmap for review and warns about old challenges in %s",
    async (locale) => {
      copy.mockResolvedValue({
        ok: true,
        proposalId: "copy-1",
        removedPastChallenges: true,
      });
      const active = { ...proposal, id: "active", isActive: true };
      show({ proposal: active, activeRoadmap: active }, locale);
      const button =
        locale === "en"
          ? "Create change proposal"
          : "Criar proposta de alteração";
      fireEvent.click(screen.getAllByRole("button", { name: button })[0]);
      await waitFor(() =>
        expect(copy).toHaveBeenCalledWith({ goalId: "goal-1" }),
      );
      await waitFor(() => expect(refresh).toHaveBeenCalled());
      expect((await screen.findByRole("status")).textContent).toContain(
        locale === "en" ? "previous week" : "semana anterior",
      );
    },
  );

  it("selects the copied proposal after the server refresh without replacing existing drafts", async () => {
    copy.mockResolvedValue({
      ok: true,
      proposalId: "copy-1",
      removedPastChallenges: false,
    });
    const active = { ...proposal, id: "active", isActive: true };
    const previous = { ...proposal, id: "previous" };
    const copied = {
      ...proposal,
      id: "copy-1",
      milestones: [
        { ...proposal.milestones[0], title: "Copied goal milestone" },
      ],
    };
    const { rerender } = show({
      proposal: previous,
      proposals: [previous],
      activeRoadmap: active,
    });
    fireEvent.click(
      within(getDesktopSidebar()).getByRole("button", {
        name: "Create change proposal",
      }),
    );
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    rerender(
      <NextIntlClientProvider locale="en" messages={{ Goals: enGoals }}>
        <RoadmapWorkspace
          goalId="goal-1"
          goalTargetDate="2027-06-30"
          locale="en"
          proposal={copied}
          proposals={[previous, copied]}
          activeRoadmap={active}
          schedule={schedule}
          localToday="2026-12-07"
          isPro
        />
      </NextIntlClientProvider>,
    );
    expect(screen.getByText("Copied goal milestone")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Active roadmap" })).toBeTruthy();
    expect(
      screen.queryByText(/Challenges from the previous week were not copied/),
    ).toBeNull();
  });

  it("reports a copy failure without switching away from the active roadmap", async () => {
    copy.mockResolvedValue({ ok: false, errorCode: "GENERIC" });
    const active = { ...proposal, id: "active", isActive: true };
    show({ proposal: active, activeRoadmap: active });
    fireEvent.click(
      within(getDesktopSidebar()).getByRole("button", {
        name: "Create change proposal",
      }),
    );
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Could not create a change proposal",
    );
    expect(
      screen
        .getByRole("button", { name: "Active roadmap" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("hides copy action when subscription is inactive", () => {
    const active = { ...proposal, id: "active", isActive: true };
    show({ proposal: active, activeRoadmap: active, isPro: false });
    expect(
      screen.queryByRole("button", { name: "Create change proposal" }),
    ).toBeNull();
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

  it("returns to the active version after approving a selected draft", async () => {
    approve.mockResolvedValue({ ok: true });
    const active = { ...proposal, id: "active", isActive: true };
    show({ proposal, proposals: [proposal], activeRoadmap: active });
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

  it("edits and saves milestone and challenge fields without generating automatically", async () => {
    save.mockResolvedValue({ ok: true });
    show({ proposal });
    fireEvent.click(
      within(getDesktopSidebar()).getByRole("button", {
        name: "Edit proposal",
      }),
    );
    const title = screen.getAllByLabelText("Title");
    fireEvent.change(title[0], { target: { value: "Revised milestone" } });
    fireEvent.change(screen.getByLabelText("Duration (minutes)"), {
      target: { value: "30" },
    });
    fireEvent.change(screen.getByLabelText("Instructions"), {
      target: { value: "Practise once" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({
          goalId: "goal-1",
          proposalId: "proposal-1",
          content: expect.objectContaining({
            milestones: [
              expect.objectContaining({ title: "Revised milestone" }),
            ],
            challenges: [
              expect.objectContaining({
                durationMinutes: 30,
                instructions: "Practise once",
              }),
            ],
          }),
        }),
      ),
    );
    expect(generate).not.toHaveBeenCalled();
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("preserves edited content on failed save and leaves the editor open", async () => {
    save.mockResolvedValue({ ok: false, errorCode: "INVALID_INPUT" });
    show({ proposal });
    fireEvent.click(
      within(getDesktopSidebar()).getByRole("button", {
        name: "Edit proposal",
      }),
    );
    fireEvent.change(screen.getAllByLabelText("Title")[0], {
      target: { value: "Unsaved change" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Could not save",
    );
    expect(
      (screen.getAllByLabelText("Title")[0] as HTMLInputElement).value,
    ).toBe("Unsaved change");
  });

  it("selects between preserved drafts and approves the selected proposal", async () => {
    approve.mockResolvedValue({ ok: true });
    const next = {
      ...proposal,
      id: "proposal-2",
      milestones: [{ ...proposal.milestones[0], title: "New path" }],
    };
    show({ proposal: next, proposals: [next, proposal] });
    expect(screen.getByText("New path")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Proposal 2" }));
    expect(screen.getByText("Tell a story")).toBeTruthy();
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
  });

  it("marks a topic as mastered without automatically generating a proposal", async () => {
    mastery.mockResolvedValue({ ok: true });
    show({ proposal });
    fireEvent.click(
      screen.getByRole("checkbox", { name: /Speaking.*Already mastered/ }),
    );
    await waitFor(() =>
      expect(mastery).toHaveBeenCalledWith({
        goalId: "goal-1",
        topic: "Speaking",
        mastered: true,
      }),
    );
    expect(generate).not.toHaveBeenCalled();
  });

  it("keeps the old proposal accessible while another proposal is processing or fails", () => {
    const running = {
      ...proposal,
      id: "proposal-2",
      status: "pending" as const,
      milestones: [],
      challenges: [],
    };
    show({ proposal: running, proposals: [running, proposal] });
    expect(screen.getByText("Tell a story")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("background");
    expect(
      screen.queryByRole("button", { name: "Generate another proposal" }),
    ).toBeNull();
  });

  it("hides editing and mastery controls in read-only mode", () => {
    show({
      proposal,
      proposals: [proposal],
      isPro: false,
      masteredTopics: ["Speaking"],
    });
    expect(screen.queryByRole("button", { name: "Edit proposal" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Generate another proposal" }),
    ).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.getByText(/Speaking.*Already mastered/)).toBeTruthy();
  });

  it("clears an old failed generation after a later retry succeeds", () => {
    const failed = {
      ...proposal,
      id: "failed-1",
      status: "failed" as const,
      milestones: [],
      challenges: [],
    };
    show({ proposal, proposals: [proposal, failed] });
    expect(screen.getByText("Tell a story")).toBeTruthy();
    expect(
      screen.queryByText("Your roadmap could not be generated"),
    ).toBeNull();
    expect(
      within(getDesktopSidebar()).getByRole("button", {
        name: "Generate another proposal",
      }),
    ).toBeTruthy();
  });

  it("removes a challenge so a draft can become an empty week", async () => {
    save.mockResolvedValue({ ok: true });
    show({ proposal });
    fireEvent.click(
      within(getDesktopSidebar()).getByRole("button", {
        name: "Edit proposal",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove challenge 1" }));
    fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Remove",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({
          content: expect.objectContaining({ challenges: [] }),
        }),
      ),
    );
  });

  it("adds a challenge to an empty draft and links it to a milestone", async () => {
    save.mockResolvedValue({ ok: true });
    show({ proposal: { ...proposal, challenges: [] } });
    fireEvent.click(
      within(getDesktopSidebar()).getByRole("button", {
        name: "Edit proposal",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Add challenge" }));
    const title = screen.getAllByLabelText("Title");
    fireEvent.change(title[1], { target: { value: "New challenge" } });
    fireEvent.change(screen.getByLabelText("Instructions"), {
      target: { value: "Do the exercise" },
    });
    fireEvent.change(screen.getByLabelText("Completion criterion"), {
      target: { value: "Finish the exercise" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({
          content: expect.objectContaining({
            challenges: [
              expect.objectContaining({
                title: "New challenge",
                milestoneId: "milestone-1",
                date: "2026-12-07",
              }),
            ],
          }),
        }),
      ),
    );
  });

  it("preserves an open editor when a background proposal completes", () => {
    const running = {
      ...proposal,
      id: "proposal-2",
      status: "pending" as const,
      milestones: [],
      challenges: [],
    };
    const { rerender } = show({
      proposal: running,
      proposals: [running, proposal],
    });
    fireEvent.click(
      within(getDesktopSidebar()).getByRole("button", {
        name: "Edit proposal",
      }),
    );
    fireEvent.change(screen.getAllByLabelText("Title")[0], {
      target: { value: "Unsaved change" },
    });
    const completed = {
      ...proposal,
      id: "proposal-2",
      milestones: [{ ...proposal.milestones[0], title: "New path" }],
    };
    rerender(
      <NextIntlClientProvider locale="en" messages={{ Goals: enGoals }}>
        <RoadmapWorkspace
          goalId="goal-1"
          goalTargetDate="2027-06-30"
          locale="en"
          proposal={completed}
          proposals={[completed, proposal]}
          schedule={schedule}
          localToday="2026-12-07"
          isPro
        />
      </NextIntlClientProvider>,
    );
    expect(
      (screen.getAllByLabelText("Title")[0] as HTMLInputElement).value,
    ).toBe("Unsaved change");
    expect(
      (screen.getByRole("button", { name: "Proposal 1" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  it("renders inline focused study view without dialog and omits Challenge 1 legend and Remove challenge button in panel edit mode", () => {
    show({ proposal });
    fireEvent.click(
      screen.getByRole("button", {
        name: "View details: Record an introduction",
      }),
    );
    expect(screen.queryByRole("dialog", { name: "Details" })).toBeNull();
    expect(screen.getByRole("region", { name: "Details" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Edit challenge" }));
    expect(screen.queryByText("Challenge 1")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Remove challenge 1" }),
    ).toBeNull();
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

  it("shows the active version first and changes to the selected draft", () => {
    const active = {
      ...proposal,
      id: "active",
      isActive: true,
      milestones: [{ ...proposal.milestones[0], title: "Active path" }],
    };
    show({ proposal, proposals: [proposal], activeRoadmap: active });
    expect(screen.getByText("Active path")).toBeTruthy();
    expect(screen.queryByText("Tell a story")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Proposal 1" }));
    expect(screen.getByText("Tell a story")).toBeTruthy();
    expect(screen.queryByText("Active path")).toBeNull();
  });

  it("pins selectedId when a background proposal completes while editing a node in the panel", () => {
    const running = {
      ...proposal,
      id: "proposal-2",
      status: "pending" as const,
      milestones: [],
      challenges: [],
    };
    const { rerender } = show({
      proposal: running,
      proposals: [running, proposal],
    });
    fireEvent.click(
      screen.getByRole("button", { name: "View details: Tell a story" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Edit milestone" }));
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Draft 1 edit" },
    });

    const completed = {
      ...proposal,
      id: "proposal-2",
      milestones: [{ ...proposal.milestones[0], title: "Newly generated" }],
    };
    rerender(
      <NextIntlClientProvider locale="en" messages={{ Goals: enGoals }}>
        <RoadmapWorkspace
          goalId="goal-1"
          goalTargetDate="2027-06-30"
          locale="en"
          proposal={completed}
          proposals={[completed, proposal]}
          schedule={schedule}
          localToday="2026-12-07"
          isPro
        />
      </NextIntlClientProvider>,
    );
    expect((screen.getByLabelText("Title") as HTMLInputElement).value).toBe(
      "Draft 1 edit",
    );
    expect(
      screen
        .getByRole("button", { name: "Proposal 2", hidden: true })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("closes UnsavedDialog, keeps edit form open, and shows error alert on invalid challenge save", async () => {
    show({ proposal });
    fireEvent.click(
      screen.getByRole("button", { name: "View details: Tell a story" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Add challenge" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Save changes" }),
    );
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByLabelText("Title")).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
  });

  it("closes UnsavedDialog, keeps edit form open, and shows error alert when server save fails", async () => {
    save.mockResolvedValue({ ok: false, errorCode: "INVALID_INPUT" });
    show({ proposal });
    fireEvent.click(
      screen.getByRole("button", { name: "View details: Tell a story" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Edit milestone" }));
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Dirty title" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Save changes" }),
    );
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Could not save",
    );
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect((screen.getByLabelText("Title") as HTMLInputElement).value).toBe(
      "Dirty title",
    );
  });

  it("resets focused study state on Approve -> Copy and Edit proposal -> Save", async () => {
    approve.mockResolvedValue({ ok: true });
    copy.mockResolvedValue({
      ok: true,
      proposalId: "copy-1",
      removedPastChallenges: false,
    });
    save.mockResolvedValue({ ok: true });
    const copied = { ...proposal, id: "copy-1" };
    const { rerender } = show({ proposal, proposals: [proposal] });
    fireEvent.click(
      screen.getByRole("button", { name: "View details: Tell a story" }),
    );
    expect(screen.getByRole("region", { name: "Details" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back to List" }));
    fireEvent.click(
      within(getDesktopSidebar()).getByRole("button", {
        name: "Approve roadmap",
      }),
    );
    await waitFor(() => expect(approve).toHaveBeenCalled());
    rerender(
      <NextIntlClientProvider locale="en" messages={{ Goals: enGoals }}>
        <RoadmapWorkspace
          goalId="goal-1"
          goalTargetDate="2027-06-30"
          locale="en"
          proposal={{ ...proposal, isActive: true }}
          proposals={[]}
          activeRoadmap={{ ...proposal, isActive: true }}
          schedule={schedule}
          localToday="2026-12-07"
          isPro
        />
      </NextIntlClientProvider>,
    );
    expect(screen.queryByRole("region", { name: "Details" })).toBeNull();

    fireEvent.click(
      within(getDesktopSidebar()).getByRole("button", {
        name: "Create change proposal",
      }),
    );
    await waitFor(() => expect(copy).toHaveBeenCalled());
    rerender(
      <NextIntlClientProvider locale="en" messages={{ Goals: enGoals }}>
        <RoadmapWorkspace
          goalId="goal-1"
          goalTargetDate="2027-06-30"
          locale="en"
          proposal={copied}
          proposals={[copied]}
          activeRoadmap={{ ...proposal, isActive: true }}
          schedule={schedule}
          localToday="2026-12-07"
          isPro
        />
      </NextIntlClientProvider>,
    );
    expect(screen.queryByRole("region", { name: "Details" })).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "View details: Tell a story" }),
    );
    expect(screen.getByRole("region", { name: "Details" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back to List" }));
    fireEvent.click(
      within(getDesktopSidebar()).getByRole("button", {
        name: "Edit proposal",
      }),
    );
    expect(screen.queryByRole("region", { name: "Details" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(screen.queryByRole("region", { name: "Details" })).toBeNull();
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

  it("returns to details view on clean Cancel and discards edits cleanly when dirty", async () => {
    show({ proposal });
    fireEvent.click(
      screen.getByRole("button", { name: "View details: Tell a story" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Edit milestone" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel editing" }));
    expect(screen.queryByLabelText("Title")).toBeNull();
    expect(screen.getByRole("region", { name: "Details" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Edit milestone" }));
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Dirty edit" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Cancel editing" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Discard changes" }),
    );
    expect(screen.queryByLabelText("Title")).toBeNull();
    const details = screen.getByRole("region", { name: "Details" });
    expect(
      within(details).getByRole("heading", { name: "Tell a story" }),
    ).toBeTruthy();
  });

  it("exits focused study view cleanly when discarding an unsaved newly added challenge", async () => {
    show({ proposal });
    fireEvent.click(
      screen.getByRole("button", { name: "View details: Tell a story" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Add challenge" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel editing" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Discard changes" }),
    );
    expect(screen.queryByRole("region", { name: "Details" })).toBeNull();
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

  it("clears stale focused study errors on close, cancel edit, node switch, and switching to active", async () => {
    save.mockResolvedValue({ ok: false, errorCode: "INVALID_INPUT" });
    const active = {
      ...proposal,
      id: "active",
      isActive: true,
      milestones: [{ ...proposal.milestones[0], title: "Active path" }],
    };
    show({ proposal, proposals: [proposal], activeRoadmap: active });
    fireEvent.click(screen.getByRole("button", { name: "Proposal 1" }));

    // 1. Close clears study view error so it does not leak to page banner
    fireEvent.click(
      screen.getByRole("button", { name: "View details: Tell a story" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Edit milestone" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Could not save",
    );
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("region", { name: "Details" })).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();

    // 2. Cancel edit clears study view error
    fireEvent.click(
      screen.getByRole("button", { name: "View details: Tell a story" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Edit milestone" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Could not save",
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancel editing" }));
    expect(screen.getByRole("region", { name: "Details" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();

    // 3. Switching to another node via the weekly sessions rail clears error
    fireEvent.click(screen.getByRole("button", { name: "Edit milestone" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Could not save",
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: /Record an introduction/,
      }),
    );
    expect(
      within(screen.getByRole("region", { name: "Details" })).getByRole(
        "heading",
        { name: "Record an introduction" },
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();

    // 4. Switching to active roadmap clears study view error
    fireEvent.click(screen.getByRole("button", { name: "Edit challenge" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Could not save",
    );
    const activeButton = screen.getByRole("button", {
      name: "Active roadmap",
    });
    await waitFor(() =>
      expect(activeButton.hasAttribute("disabled")).toBe(false),
    );
    fireEvent.click(activeButton);
    expect(screen.queryByRole("region", { name: "Details" })).toBeNull();
    expect(screen.getByText("Active path")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps active roadmap visible and hides Approve until copied draft arrives after refresh", async () => {
    copy.mockResolvedValue({
      ok: true,
      proposalId: "copy-1",
      removedPastChallenges: false,
    });
    const active: RoadmapProposalDTO = {
      ...proposal,
      id: "active",
      isActive: true,
      milestones: [{ ...proposal.milestones[0], title: "Active path" }],
    };
    const copied: RoadmapProposalDTO = {
      ...proposal,
      id: "copy-1",
      milestones: [{ ...proposal.milestones[0], title: "Copied draft path" }],
    };
    const { rerender } = show({
      proposal: active,
      proposals: [],
      activeRoadmap: active,
    });

    fireEvent.click(
      within(getDesktopSidebar()).getByRole("button", {
        name: "Create change proposal",
      }),
    );
    await waitFor(() => expect(refresh).toHaveBeenCalled());

    expect(screen.getByText("Active path")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Approve roadmap" }),
    ).toBeNull();
    expect(
      screen
        .getByRole("button", { name: "Active roadmap" })
        .getAttribute("aria-pressed"),
    ).toBe("true");

    rerender(
      <NextIntlClientProvider locale="en" messages={{ Goals: enGoals }}>
        <RoadmapWorkspace
          goalId="goal-1"
          goalTargetDate="2027-06-30"
          locale="en"
          proposal={copied}
          proposals={[copied]}
          activeRoadmap={active}
          schedule={schedule}
          localToday="2026-12-07"
          isPro
        />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText("Copied draft path")).toBeTruthy();
    expect(
      screen.getAllByRole("button", { name: "Approve roadmap" }).length,
    ).toBeGreaterThan(0);
    expect(
      screen
        .getByRole("button", { name: "Active roadmap" })
        .getAttribute("aria-pressed"),
    ).toBe("false");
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
