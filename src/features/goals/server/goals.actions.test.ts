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
vi.mock("@/features/goals/server/goals.server", async () => {
  const actual =
    await vi.importActual<typeof GoalsServerModule>("./goals.server");
  return {
    ...actual,
    createLearningGoalForUser: (...args: unknown[]) =>
      mockCreateLearningGoalForUser(...args),
  };
});

import type {
  CreateLearningGoalInput,
  LearningGoalDTO,
} from "@/features/goals/goals.schemas";
import {
  getCorrelationContext,
  type CorrelationContext,
} from "@/lib/observability/context.server";
import { logger } from "@/lib/observability/logger.server";
import { createLearningGoalAction } from "./goals.actions";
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
  firstChallenge: validInput.firstChallenge,
  createdAt: "2026-12-13T12:00:00.000Z",
  updatedAt: "2026-12-13T12:00:00.000Z",
};

describe("goals.actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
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

  it("creates goal inside correlation context, revalidates dashboard and goals/new paths, and returns goal", async () => {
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
    expect(mockRevalidatePath).toHaveBeenCalledWith(
      "/[locale]/goals/new",
      "page",
    );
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
});
