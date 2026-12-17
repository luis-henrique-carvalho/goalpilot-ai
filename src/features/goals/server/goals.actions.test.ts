import { beforeEach, describe, expect, it, vi } from "vitest";
import type * as GoalsServerModule from "./goals.server";

vi.mock("server-only", () => ({}));

const mockGetCurrentSession = vi.fn();
vi.mock("@/lib/auth/session.server", () => ({
  getCurrentSession: () => mockGetCurrentSession(),
}));

const mockHasActiveProSubscription = vi.fn();
vi.mock("@/features/billing/server/billing-queries.server", () => ({
  hasActiveProSubscription: (userId?: string) =>
    mockHasActiveProSubscription(userId),
}));

const mockRevalidatePath = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

const mockCreateLearningGoalForUser = vi.fn();
const mockUpdateLearningGoalForUser = vi.fn();
const mockDeleteLearningGoalForUser = vi.fn();
vi.mock("@/features/goals/server/goals.server", async () => {
  const actual =
    await vi.importActual<typeof GoalsServerModule>("./goals.server");
  return {
    ...actual,
    createLearningGoalForUser: (...args: unknown[]) =>
      mockCreateLearningGoalForUser(...args),
    updateLearningGoalForUser: (...args: unknown[]) =>
      mockUpdateLearningGoalForUser(...args),
    deleteLearningGoalForUser: (...args: unknown[]) =>
      mockDeleteLearningGoalForUser(...args),
  };
});

const mockCreateRoadmapProposalForUser = vi.fn();
const mockFailRoadmapProposal = vi.fn();
vi.mock("@/features/roadmap/server/roadmap.server", () => ({
  createRoadmapProposalForUser: (...args: unknown[]) =>
    mockCreateRoadmapProposalForUser(...args),
  failRoadmapProposal: (...args: unknown[]) => mockFailRoadmapProposal(...args),
}));

const mockInngestSend = vi.fn();
vi.mock("@/lib/inngest/client", () => ({
  inngest: {
    send: (...args: unknown[]) => mockInngestSend(...args),
  },
}));

const mockSuggestGoalCriterionWithAi = vi.fn();
vi.mock("@/features/goals/server/goal-suggestion.server", () => ({
  suggestGoalCriterionWithAi: (...args: unknown[]) =>
    mockSuggestGoalCriterionWithAi(...args),
}));

import type {
  CreateLearningGoalInput,
  LearningGoalDTO,
  StudyScheduleDTO,
  UpdateLearningGoalInput,
} from "@/features/goals/goals.schemas";
import {
  getCorrelationContext,
  type CorrelationContext,
} from "@/lib/observability/context.server";
import { logger } from "@/lib/observability/logger.server";
import {
  createLearningGoalAction,
  deleteLearningGoalAction,
  suggestGoalCriterionAction,
  updateLearningGoalAction,
} from "./goals.actions";
import { GoalsError } from "./goals.server";

const validInput: CreateLearningGoalInput = {
  outcome: "Build a natural-light portrait portfolio",
  targetDate: "2099-09-01",
  currentLevel: "Beginner",
  successCriterion: "10 curated portraits",
  firstChallenge: "Take one window-light portrait",
  studySchedule: {
    timezone: "America/Sao_Paulo",
    mondayMinutes: 60,
    tuesdayMinutes: 0,
    wednesdayMinutes: 60,
    thursdayMinutes: 0,
    fridayMinutes: 60,
    saturdayMinutes: 0,
    sundayMinutes: 0,
  },
};

const sampleGoal: LearningGoalDTO = {
  id: "goal_1",
  userId: "usr_1",
  outcome: validInput.outcome,
  targetDate: validInput.targetDate,
  currentLevel: "Beginner",
  successCriterion: validInput.successCriterion,
  targetValue: null,
  baselineValue: null,
  baselineStatus: "pending",
  firstChallenge: "Take one window-light portrait",
  createdAt: "2026-12-13T12:00:00.000Z",
  updatedAt: "2026-12-13T12:00:00.000Z",
};

const validUpdateInput: UpdateLearningGoalInput = {
  goalId: "goal_1",
  targetDate: "2099-10-15",
  studySchedule: validInput.studySchedule,
};

const sampleStudySchedule: StudyScheduleDTO = {
  id: "sched_1",
  userId: "usr_1",
  timezone: validInput.studySchedule.timezone,
  mondayMinutes: validInput.studySchedule.mondayMinutes,
  tuesdayMinutes: validInput.studySchedule.tuesdayMinutes,
  wednesdayMinutes: validInput.studySchedule.wednesdayMinutes,
  thursdayMinutes: validInput.studySchedule.thursdayMinutes,
  fridayMinutes: validInput.studySchedule.fridayMinutes,
  saturdayMinutes: validInput.studySchedule.saturdayMinutes,
  sundayMinutes: validInput.studySchedule.sundayMinutes,
  weeklyMinutes: 180,
  createdAt: "2026-12-13T12:00:00.000Z",
  updatedAt: "2026-12-13T12:05:00.000Z",
};

describe("goals.actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCreateRoadmapProposalForUser.mockResolvedValue("prop_1");
    mockInngestSend.mockResolvedValue(undefined);
    mockFailRoadmapProposal.mockResolvedValue(undefined);
  });

  it("rejects unauthenticated createLearningGoalAction calls with UNAUTHORIZED", async () => {
    mockGetCurrentSession.mockResolvedValueOnce(null);

    await expect(createLearningGoalAction(validInput)).resolves.toEqual({
      ok: false,
      errorCode: "UNAUTHORIZED",
    });
    expect(mockHasActiveProSubscription).not.toHaveBeenCalled();
    expect(mockCreateLearningGoalForUser).not.toHaveBeenCalled();
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it("rejects non-pro subscribers with FORBIDDEN", async () => {
    mockGetCurrentSession.mockResolvedValueOnce({
      user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
    });
    mockHasActiveProSubscription.mockResolvedValueOnce(false);

    await expect(createLearningGoalAction(validInput)).resolves.toEqual({
      ok: false,
      errorCode: "FORBIDDEN",
    });
    expect(mockHasActiveProSubscription).toHaveBeenCalledWith("usr_1");
    expect(mockCreateLearningGoalForUser).not.toHaveBeenCalled();
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it("rejects invalid payloads with INVALID_INPUT", async () => {
    mockGetCurrentSession.mockResolvedValueOnce({
      user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
    });
    mockHasActiveProSubscription.mockResolvedValueOnce(true);

    await expect(
      createLearningGoalAction({
        ...validInput,
        outcome: "   ",
      }),
    ).resolves.toEqual({
      ok: false,
      errorCode: "INVALID_INPUT",
    });
    expect(mockCreateLearningGoalForUser).not.toHaveBeenCalled();
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it("preserves INVALID_TARGET_DATE and ZERO_WEEKLY_MINUTES during createLearningGoalAction validation", async () => {
    mockGetCurrentSession.mockResolvedValue({
      user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
    });
    mockHasActiveProSubscription.mockResolvedValue(true);

    await expect(
      createLearningGoalAction({
        ...validInput,
        targetDate: "2000-01-01",
      }),
    ).resolves.toEqual({
      ok: false,
      errorCode: "INVALID_TARGET_DATE",
    });

    await expect(
      createLearningGoalAction({
        ...validInput,
        studySchedule: {
          timezone: "UTC",
          mondayMinutes: 0,
          tuesdayMinutes: 0,
          wednesdayMinutes: 0,
          thursdayMinutes: 0,
          fridayMinutes: 0,
          saturdayMinutes: 0,
          sundayMinutes: 0,
        },
      }),
    ).resolves.toEqual({
      ok: false,
      errorCode: "ZERO_WEEKLY_MINUTES",
    });

    expect(mockCreateLearningGoalForUser).not.toHaveBeenCalled();
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it("creates goal inside correlation context, revalidates dashboard, goals, and goals/new paths, and returns goal", async () => {
    mockGetCurrentSession.mockResolvedValueOnce({
      user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
    });
    mockHasActiveProSubscription.mockResolvedValueOnce(true);

    let observedContext: CorrelationContext | undefined;
    mockCreateLearningGoalForUser.mockImplementationOnce(async () => {
      observedContext = getCorrelationContext();
      return sampleGoal;
    });

    await expect(createLearningGoalAction(validInput)).resolves.toEqual({
      ok: true,
      goal: sampleGoal,
    });

    expect(observedContext?.requestId).toBeTruthy();
    expect(observedContext).toMatchObject({
      userId: "usr_1",
      source: "goals.createLearningGoal",
    });
    expect(mockCreateLearningGoalForUser).toHaveBeenCalledWith({
      userId: "usr_1",
      input: expect.objectContaining({
        outcome: validInput.outcome,
        baselineStatus: "pending",
        baselineValue: null,
      }),
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith(
      "/[locale]/dashboard",
      "page",
    );
    expect(mockRevalidatePath).toHaveBeenCalledWith("/[locale]/goals", "page");
    expect(mockRevalidatePath).toHaveBeenCalledWith(
      "/[locale]/goals/[goalId]/roadmap",
      "page",
    );
    expect(mockRevalidatePath).toHaveBeenCalledWith(
      "/[locale]/goals/new",
      "page",
    );
    expect(mockCreateRoadmapProposalForUser).toHaveBeenCalledWith({
      userId: "usr_1",
      goalId: "goal_1",
      locale: "en",
    });
    expect(mockInngestSend).toHaveBeenCalledWith({
      id: "roadmap-prop_1",
      name: "app/roadmap.generate",
      data: { userId: "usr_1", proposalId: "prop_1" },
    });
  });

  it("maps domain GoalsError cleanly without logging unexpected server error", async () => {
    const errorSpy = vi.spyOn(logger, "error");
    mockGetCurrentSession.mockResolvedValueOnce({
      user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
    });
    mockHasActiveProSubscription.mockResolvedValueOnce(true);
    mockCreateLearningGoalForUser.mockRejectedValueOnce(
      new GoalsError("INVALID_TARGET_DATE", "Date must be in future"),
    );

    await expect(createLearningGoalAction(validInput)).resolves.toEqual({
      ok: false,
      errorCode: "INVALID_TARGET_DATE",
    });
    expect(errorSpy).not.toHaveBeenCalled();
    expect(mockRevalidatePath).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it("reports unexpected errors and returns GENERIC", async () => {
    const errorSpy = vi.spyOn(logger, "error");
    mockGetCurrentSession.mockResolvedValueOnce({
      user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
    });
    mockHasActiveProSubscription.mockResolvedValueOnce(true);
    const boom = new Error("DB connection failed");
    mockCreateLearningGoalForUser.mockRejectedValueOnce(boom);

    await expect(createLearningGoalAction(validInput)).resolves.toEqual({
      ok: false,
      errorCode: "GENERIC",
    });
    expect(errorSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        err: boom,
        userId: "usr_1",
        tags: expect.objectContaining({
          action: "createLearningGoalAction",
        }),
      }),
      "Server error captured",
    );
    expect(mockRevalidatePath).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  describe("updateLearningGoalAction", () => {
    it("rejects unauthenticated callers with UNAUTHORIZED", async () => {
      mockGetCurrentSession.mockResolvedValueOnce(null);

      await expect(updateLearningGoalAction(validUpdateInput)).resolves.toEqual(
        {
          ok: false,
          errorCode: "UNAUTHORIZED",
        },
      );
      expect(mockHasActiveProSubscription).not.toHaveBeenCalled();
      expect(mockUpdateLearningGoalForUser).not.toHaveBeenCalled();
      expect(mockRevalidatePath).not.toHaveBeenCalled();
    });

    it("rejects non-pro subscribers with FORBIDDEN", async () => {
      mockGetCurrentSession.mockResolvedValueOnce({
        user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
      });
      mockHasActiveProSubscription.mockResolvedValueOnce(false);

      await expect(updateLearningGoalAction(validUpdateInput)).resolves.toEqual(
        {
          ok: false,
          errorCode: "FORBIDDEN",
        },
      );
      expect(mockUpdateLearningGoalForUser).not.toHaveBeenCalled();
      expect(mockRevalidatePath).not.toHaveBeenCalled();
    });

    it("rejects invalid update payloads with INVALID_INPUT", async () => {
      mockGetCurrentSession.mockResolvedValueOnce({
        user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
      });
      mockHasActiveProSubscription.mockResolvedValueOnce(true);

      await expect(
        updateLearningGoalAction({
          ...validUpdateInput,
          goalId: "   ",
        }),
      ).resolves.toEqual({
        ok: false,
        errorCode: "INVALID_INPUT",
      });
      expect(mockUpdateLearningGoalForUser).not.toHaveBeenCalled();
      expect(mockRevalidatePath).not.toHaveBeenCalled();
    });

    it("preserves INVALID_TARGET_DATE and ZERO_WEEKLY_MINUTES during updateLearningGoalAction validation", async () => {
      mockGetCurrentSession.mockResolvedValue({
        user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
      });
      mockHasActiveProSubscription.mockResolvedValue(true);

      await expect(
        updateLearningGoalAction({
          ...validUpdateInput,
          targetDate: "2000-01-01",
        }),
      ).resolves.toEqual({
        ok: false,
        errorCode: "INVALID_TARGET_DATE",
      });

      await expect(
        updateLearningGoalAction({
          ...validUpdateInput,
          studySchedule: {
            timezone: "UTC",
            mondayMinutes: 0,
            tuesdayMinutes: 0,
            wednesdayMinutes: 0,
            thursdayMinutes: 0,
            fridayMinutes: 0,
            saturdayMinutes: 0,
            sundayMinutes: 0,
          },
        }),
      ).resolves.toEqual({
        ok: false,
        errorCode: "ZERO_WEEKLY_MINUTES",
      });

      expect(mockUpdateLearningGoalForUser).not.toHaveBeenCalled();
      expect(mockRevalidatePath).not.toHaveBeenCalled();
    });

    it("updates goal inside correlation context, revalidates dashboard, goals, and goals/new, and returns updated goal and studySchedule", async () => {
      mockGetCurrentSession.mockResolvedValueOnce({
        user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
      });
      mockHasActiveProSubscription.mockResolvedValueOnce(true);

      const updatedGoal: LearningGoalDTO = {
        ...sampleGoal,
        targetDate: validUpdateInput.targetDate,
      };
      let observedContext: CorrelationContext | undefined;
      mockUpdateLearningGoalForUser.mockImplementationOnce(async () => {
        observedContext = getCorrelationContext();
        return { goal: updatedGoal, studySchedule: sampleStudySchedule };
      });

      await expect(updateLearningGoalAction(validUpdateInput)).resolves.toEqual(
        {
          ok: true,
          goal: updatedGoal,
          studySchedule: sampleStudySchedule,
        },
      );

      expect(observedContext?.requestId).toBeTruthy();
      expect(observedContext).toMatchObject({
        userId: "usr_1",
        source: "goals.updateLearningGoal",
      });
      expect(mockUpdateLearningGoalForUser).toHaveBeenCalledWith({
        userId: "usr_1",
        input: validUpdateInput,
      });
      expect(mockRevalidatePath).toHaveBeenCalledWith(
        "/[locale]/dashboard",
        "page",
      );
      expect(mockRevalidatePath).toHaveBeenCalledWith(
        "/[locale]/goals",
        "page",
      );
      expect(mockRevalidatePath).toHaveBeenCalledWith(
        "/[locale]/goals/new",
        "page",
      );
    });

    it("maps GoalsError(NOT_FOUND) without logging unexpected error", async () => {
      const errorSpy = vi.spyOn(logger, "error");
      mockGetCurrentSession.mockResolvedValueOnce({
        user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
      });
      mockHasActiveProSubscription.mockResolvedValueOnce(true);
      mockUpdateLearningGoalForUser.mockRejectedValueOnce(
        new GoalsError("NOT_FOUND", "Learning goal not found"),
      );

      await expect(updateLearningGoalAction(validUpdateInput)).resolves.toEqual(
        {
          ok: false,
          errorCode: "NOT_FOUND",
        },
      );
      expect(errorSpy).not.toHaveBeenCalled();
      expect(mockRevalidatePath).not.toHaveBeenCalled();
      errorSpy.mockRestore();
    });

    it("reports unexpected errors and returns GENERIC", async () => {
      const errorSpy = vi.spyOn(logger, "error");
      mockGetCurrentSession.mockResolvedValueOnce({
        user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
      });
      mockHasActiveProSubscription.mockResolvedValueOnce(true);
      const boom = new Error("DB error");
      mockUpdateLearningGoalForUser.mockRejectedValueOnce(boom);

      await expect(updateLearningGoalAction(validUpdateInput)).resolves.toEqual(
        {
          ok: false,
          errorCode: "GENERIC",
        },
      );
      expect(errorSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          err: boom,
          userId: "usr_1",
          tags: expect.objectContaining({
            action: "updateLearningGoalAction",
          }),
        }),
        "Server error captured",
      );
      expect(mockRevalidatePath).not.toHaveBeenCalled();
      errorSpy.mockRestore();
    });
  });

  describe("deleteLearningGoalAction", () => {
    it("rejects unauthenticated callers with UNAUTHORIZED", async () => {
      mockGetCurrentSession.mockResolvedValueOnce(null);

      await expect(
        deleteLearningGoalAction({ goalId: "goal_1" }),
      ).resolves.toEqual({
        ok: false,
        errorCode: "UNAUTHORIZED",
      });
      expect(mockHasActiveProSubscription).not.toHaveBeenCalled();
      expect(mockDeleteLearningGoalForUser).not.toHaveBeenCalled();
      expect(mockRevalidatePath).not.toHaveBeenCalled();
    });

    it("rejects non-pro subscribers with FORBIDDEN", async () => {
      mockGetCurrentSession.mockResolvedValueOnce({
        user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
      });
      mockHasActiveProSubscription.mockResolvedValueOnce(false);

      await expect(
        deleteLearningGoalAction({ goalId: "goal_1" }),
      ).resolves.toEqual({
        ok: false,
        errorCode: "FORBIDDEN",
      });
      expect(mockDeleteLearningGoalForUser).not.toHaveBeenCalled();
      expect(mockRevalidatePath).not.toHaveBeenCalled();
    });

    it("rejects invalid payloads with INVALID_INPUT", async () => {
      mockGetCurrentSession.mockResolvedValueOnce({
        user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
      });
      mockHasActiveProSubscription.mockResolvedValueOnce(true);

      await expect(deleteLearningGoalAction({ goalId: "  " })).resolves.toEqual(
        {
          ok: false,
          errorCode: "INVALID_INPUT",
        },
      );
      expect(mockDeleteLearningGoalForUser).not.toHaveBeenCalled();
      expect(mockRevalidatePath).not.toHaveBeenCalled();
    });

    it("deletes goal inside correlation context, revalidates dashboard and goals, and returns deletedGoalId", async () => {
      mockGetCurrentSession.mockResolvedValueOnce({
        user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
      });
      mockHasActiveProSubscription.mockResolvedValueOnce(true);

      let observedContext: CorrelationContext | undefined;
      mockDeleteLearningGoalForUser.mockImplementationOnce(async () => {
        observedContext = getCorrelationContext();
        return { deletedGoalId: "goal_1" };
      });

      await expect(
        deleteLearningGoalAction({ goalId: "goal_1" }),
      ).resolves.toEqual({
        ok: true,
        deletedGoalId: "goal_1",
      });

      expect(observedContext?.requestId).toBeTruthy();
      expect(observedContext).toMatchObject({
        userId: "usr_1",
        source: "goals.deleteLearningGoal",
      });
      expect(mockDeleteLearningGoalForUser).toHaveBeenCalledWith({
        userId: "usr_1",
        goalId: "goal_1",
      });
      expect(mockRevalidatePath).toHaveBeenCalledWith(
        "/[locale]/dashboard",
        "page",
      );
      expect(mockRevalidatePath).toHaveBeenCalledWith(
        "/[locale]/goals",
        "page",
      );
    });

    it("maps GoalsError(NOT_FOUND) without logging unexpected error", async () => {
      const errorSpy = vi.spyOn(logger, "error");
      mockGetCurrentSession.mockResolvedValueOnce({
        user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
      });
      mockHasActiveProSubscription.mockResolvedValueOnce(true);
      mockDeleteLearningGoalForUser.mockRejectedValueOnce(
        new GoalsError("NOT_FOUND", "Learning goal not found"),
      );

      await expect(
        deleteLearningGoalAction({ goalId: "goal_1" }),
      ).resolves.toEqual({
        ok: false,
        errorCode: "NOT_FOUND",
      });
      expect(errorSpy).not.toHaveBeenCalled();
      expect(mockRevalidatePath).not.toHaveBeenCalled();
      errorSpy.mockRestore();
    });

    it("reports unexpected errors and returns GENERIC", async () => {
      const errorSpy = vi.spyOn(logger, "error");
      mockGetCurrentSession.mockResolvedValueOnce({
        user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
      });
      mockHasActiveProSubscription.mockResolvedValueOnce(true);
      const boom = new Error("DB error");
      mockDeleteLearningGoalForUser.mockRejectedValueOnce(boom);

      await expect(
        deleteLearningGoalAction({ goalId: "goal_1" }),
      ).resolves.toEqual({
        ok: false,
        errorCode: "GENERIC",
      });
      expect(errorSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          err: boom,
          userId: "usr_1",
          tags: expect.objectContaining({
            action: "deleteLearningGoalAction",
          }),
        }),
        "Server error captured",
      );
      expect(mockRevalidatePath).not.toHaveBeenCalled();
      errorSpy.mockRestore();
    });
  });

  describe("diagnosticContext forwarding", () => {
    it("forwards normalized diagnosticContext in createLearningGoalAction and updateLearningGoalAction", async () => {
      mockGetCurrentSession.mockResolvedValue({
        user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
      });
      mockHasActiveProSubscription.mockResolvedValue(true);

      const brief = {
        toolsOrStack: ["TypeScript", "Vitest"],
        blockers: ["Mocking"],
        studyPreferences: ["TDD"],
        constraints: [],
        notes: "Short sessions",
      };
      mockCreateLearningGoalForUser.mockResolvedValueOnce({
        ...sampleGoal,
        diagnosticContext: brief,
      });

      const createRes = await createLearningGoalAction({
        ...validInput,
        diagnosticContext: {
          toolsOrStack: ["  TypeScript ", "Vitest", "TypeScript"],
          blockers: ["Mocking"],
          studyPreferences: ["TDD"],
          constraints: [],
          notes: "  Short sessions  ",
        },
      });
      expect(createRes).toEqual({
        ok: true,
        goal: { ...sampleGoal, diagnosticContext: brief },
      });
      expect(mockCreateLearningGoalForUser).toHaveBeenCalledWith({
        userId: "usr_1",
        input: expect.objectContaining({
          diagnosticContext: brief,
        }),
      });

      mockUpdateLearningGoalForUser.mockResolvedValueOnce({
        goal: { ...sampleGoal, diagnosticContext: brief },
        studySchedule: sampleStudySchedule,
      });

      const updateRes = await updateLearningGoalAction({
        ...validUpdateInput,
        diagnosticContext: {
          toolsOrStack: ["  TypeScript ", "Vitest"],
          blockers: ["Mocking"],
          studyPreferences: ["TDD"],
          constraints: [],
          notes: "  Short sessions  ",
        },
      });
      expect(updateRes).toEqual({
        ok: true,
        goal: { ...sampleGoal, diagnosticContext: brief },
        studySchedule: sampleStudySchedule,
      });
      expect(mockUpdateLearningGoalForUser).toHaveBeenCalledWith({
        userId: "usr_1",
        input: {
          ...validUpdateInput,
          diagnosticContext: brief,
        },
      });
    });
  });

  describe("roadmap preview queuing & criterion suggestion", () => {
    it("cleans up pending proposal when inngest.send fails without failing goal creation", async () => {
      mockGetCurrentSession.mockResolvedValueOnce({
        user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
      });
      mockHasActiveProSubscription.mockResolvedValueOnce(true);
      mockCreateLearningGoalForUser.mockResolvedValueOnce(sampleGoal);
      mockCreateRoadmapProposalForUser.mockResolvedValueOnce("prop_fail");
      mockInngestSend.mockRejectedValueOnce(new Error("Inngest offline"));

      const result = await createLearningGoalAction(validInput, {
        locale: "pt-BR",
      });

      expect(result).toEqual({ ok: true, goal: sampleGoal });
      expect(mockCreateRoadmapProposalForUser).toHaveBeenCalledWith({
        userId: "usr_1",
        goalId: "goal_1",
        locale: "pt-BR",
      });
      expect(mockFailRoadmapProposal).toHaveBeenCalledWith({
        userId: "usr_1",
        proposalId: "prop_fail",
      });
    });

    it("enforces auth, Pro check, validation, and returns suggestion in suggestGoalCriterionAction", async () => {
      mockGetCurrentSession.mockResolvedValueOnce(null);
      await expect(
        suggestGoalCriterionAction({
          outcome: "Lead interviews in English",
          locale: "en",
        }),
      ).resolves.toEqual({ ok: false, errorCode: "UNAUTHORIZED" });

      mockGetCurrentSession.mockResolvedValueOnce({
        user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
      });
      mockHasActiveProSubscription.mockResolvedValueOnce(false);
      await expect(
        suggestGoalCriterionAction({
          outcome: "Lead interviews in English",
          locale: "en",
        }),
      ).resolves.toEqual({ ok: false, errorCode: "FORBIDDEN" });

      mockGetCurrentSession.mockResolvedValueOnce({
        user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
      });
      mockHasActiveProSubscription.mockResolvedValueOnce(true);
      await expect(
        suggestGoalCriterionAction({
          outcome: "   ",
          locale: "en",
        }),
      ).resolves.toEqual({ ok: false, errorCode: "INVALID_INPUT" });

      mockGetCurrentSession.mockResolvedValueOnce({
        user: { id: "usr_1", email: "ada@example.com", name: "Ada" },
      });
      mockHasActiveProSubscription.mockResolvedValueOnce(true);
      mockSuggestGoalCriterionWithAi.mockResolvedValueOnce({
        successCriterion: "Conduct a 20-min mock interview without notes",
        source: "ai",
      });

      await expect(
        suggestGoalCriterionAction({
          outcome: "Lead interviews in English",
          currentLevel: "Practicing",
          locale: "en",
        }),
      ).resolves.toEqual({
        ok: true,
        successCriterion: "Conduct a 20-min mock interview without notes",
        source: "ai",
      });
    });
  });
});
