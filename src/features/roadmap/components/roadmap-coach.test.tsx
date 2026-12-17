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

const generate = vi.fn();
const approve = vi.fn();
const completeSession = vi.fn();
const recordFinalProof = vi.fn();
const ensureSessionDetail = vi.fn();
const refresh = vi.fn();
const fetchMock = vi.fn();

vi.mock("@/features/roadmap/server/roadmap.actions", () => ({
  generateRoadmapAction: (...args: unknown[]) => generate(...args),
  approveRoadmapAction: (...args: unknown[]) => approve(...args),
  completeSessionAction: (...args: unknown[]) => completeSession(...args),
  recordFinalProofAction: (...args: unknown[]) => recordFinalProof(...args),
  ensureSessionDetailAction: (...args: unknown[]) =>
    ensureSessionDetail(...args),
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

const previewProposal: RoadmapProposalDTO = {
  id: "preview-1",
  goalId: "goal-1",
  status: "completed",
  isActive: false,
  weekStart: "2026-12-07",
  timezone: "America/Sao_Paulo",
  progressDayIndex: 0,
  finalProofTaken: false,
  finalProofScore: null,
  pedagogicalSummary: "Build transactional backend skills step by step.",
  milestones: [
    {
      id: "m-draft-1",
      title: "Schema & Transactions",
      description: "Design relational schemas",
      targetDate: "2027-02-01",
      topics: ["SQL Transactions"],
    },
  ],
  challenges: [
    {
      id: "c-draft-1",
      milestoneId: "m-draft-1",
      title: "Monday heavy query drill",
      date: "2026-12-07",
      scheduledDateLabel: "Week 1 · Mon",
      durationMinutes: 60,
      modality: "practice",
      focusSummary: "Implement multi-step transactional updates.",
      instructions: "Implement multi-step transactional updates.",
      completionCriterion: "All SQL checks pass.",
      jitGenerated: true,
      completed: false,
    },
    {
      id: "c-draft-2",
      milestoneId: "m-draft-1",
      title: "Thursday concurrency review",
      date: "2026-12-10",
      scheduledDateLabel: "Week 1 · Thu",
      durationMinutes: 45,
      modality: "review",
      focusSummary: "Review lock behavior under load.",
      instructions: "Review lock behavior under load.",
      completionCriterion: "Zero race conditions.",
      jitGenerated: true,
      completed: false,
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
        goalSuccessCriterion="Ship transactional Postgres suite"
        locale={locale}
        proposal={previewProposal}
        activeRoadmap={null}
        schedule={schedule}
        localToday="2026-12-07"
        isPro
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

describe("CoachPreviewBanner and pre-confirmation preview workflow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("adjusts preview via Coach API, highlights changed session, and confirms roadmap", async () => {
    approve.mockResolvedValue({ ok: true });
    const updatedPreview: RoadmapProposalDTO = {
      ...previewProposal,
      challenges: [
        previewProposal.challenges[0],
        {
          ...previewProposal.challenges[1],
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
          changeSummary: "Thursday reduced to 20m",
          changedNodeIds: ["c-draft-2"],
          proposedContent: {
            pedagogicalSummary: updatedPreview.pedagogicalSummary,
            milestones: updatedPreview.milestones,
            challenges: updatedPreview.challenges,
          },
          draftProposal: updatedPreview,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    renderWorkspace();

    const banner = screen.getByRole("region", { name: "Preview to confirm" });
    const input = within(banner).getByLabelText(
      "Ask the Coach for a preview adjustment before confirming",
    );
    fireEvent.change(input, { target: { value: "Make Thursday 20 min" } });
    fireEvent.click(
      within(banner).getByRole("button", { name: "Adjust preview" }),
    );

    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/goals/goal-1/roadmap/coach");
    expect(JSON.parse(String(init?.body))).toMatchObject({
      proposalId: "preview-1",
      prompt: "Make Thursday 20 min",
      scope: { kind: "week" },
      locale: "en",
    });

    expect(
      await within(banner).findByText("Shortened Thursday to 20 min."),
    ).toBeTruthy();
    expect(
      within(banner).getByText("Applied to preview: Thursday reduced to 20m"),
    ).toBeTruthy();
    expect(screen.getByText("Thursday light lock check")).toBeTruthy();
    expect(screen.getByText("Adjusted")).toBeTruthy();

    fireEvent.click(
      within(banner).getByRole("button", { name: "Confirm and start roadmap" }),
    );
    await waitFor(() =>
      expect(approve).toHaveBeenCalledWith({
        goalId: "goal-1",
        proposalId: "preview-1",
      }),
    );
  });

  it("supports quick prompt preset in pt-BR and surfaces inline errors preserving prompt", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ ok: false, errorCode: "CAPACITY_EXCEEDED" }),
        { status: 422, headers: { "content-type": "application/json" } },
      ),
    );

    renderWorkspace({}, "pt-BR");

    const banner = screen.getByRole("region", {
      name: "Prévia para confirmar",
    });
    const input = within(banner).getByLabelText(
      "Pedir ajuste ao Coach antes de confirmar",
    );
    fireEvent.change(input, {
      target: { value: "Adicionar 90 min na segunda" },
    });
    fireEvent.click(
      within(banner).getByRole("button", { name: "Ajustar prévia" }),
    );

    const alert = await within(banner).findByRole("alert");
    expect(alert.textContent).toContain("ultrapassa sua disponibilidade");
    expect((input as HTMLInputElement).value).toBe(
      "Adicionar 90 min na segunda",
    );
  });

  it("disables Coach controls for non-Pro users and hides banner when active", () => {
    const { rerender } = renderWorkspace({ isPro: false });
    const input = screen.getByLabelText(
      "Ask the Coach for a preview adjustment before confirming",
    );
    expect((input as HTMLInputElement).disabled).toBe(true);
    expect(
      screen.queryByRole("button", { name: "Confirm and start roadmap" }),
    ).toBeNull();

    rerender(
      <NextIntlClientProvider locale="en" messages={{ Goals: enGoals }}>
        <RoadmapWorkspace
          goalId="goal-1"
          goalTitle="Master PostgreSQL"
          goalTargetDate="2027-06-01"
          locale="en"
          proposal={previewProposal}
          activeRoadmap={{ ...previewProposal, id: "active-1", isActive: true }}
          schedule={schedule}
          localToday="2026-12-07"
          isPro
        />
      </NextIntlClientProvider>,
    );

    expect(
      screen.queryByRole("region", { name: "Preview to confirm" }),
    ).toBeNull();
  });
});
