import "server-only";

import { and, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { db as defaultDb } from "@/db";
import {
  learningAnalyticsEvent,
  learningGoal,
  studySchedule,
  type LearningGoal,
  type StudySchedule,
} from "@/db/schema";
import {
  BASELINE_STATUSES,
  calculateWeeklyMinutes,
  createLearningGoalInputSchemaForToday,
  deleteLearningGoalInputSchema,
  diagnosticBriefSchema,
  evaluateGoalFeasibility,
  getLocalIsoDate,
  normalizeDiagnosticBrief,
  resolveGoalValidationErrorCode,
  updateLearningGoalInputSchemaForToday,
  type BaselineStatus,
  type CreateLearningGoalInput,
  type DiagnosticBrief,
  type LearningAnalyticsEventType,
  type LearningGoalDTO,
  type ParsedLearningGoalInput,
  type ParsedUpdateLearningGoalInput,
  type StudyScheduleDTO,
  type StudyScheduleInput,
  type UpdateLearningGoalInput,
} from "@/features/goals/goals.schemas";
import { logger } from "@/lib/observability/logger.server";
import { withSpan } from "@/lib/observability/tracer.server";

export type GoalsErrorCode =
  "INVALID_INPUT" | "INVALID_TARGET_DATE" | "ZERO_WEEKLY_MINUTES" | "NOT_FOUND";

export class GoalsError extends Error {
  constructor(
    public readonly code: GoalsErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "GoalsError";
  }
}

export interface GoalsDeps {
  db?: typeof defaultDb;
}

export interface CreateLearningGoalParams extends GoalsDeps {
  userId: string;
  input: CreateLearningGoalInput;
  today?: string;
}

export interface UpdateLearningGoalParams extends GoalsDeps {
  userId: string;
  input: UpdateLearningGoalInput;
  today?: string;
}

export interface DeleteLearningGoalParams extends GoalsDeps {
  userId: string;
  goalId: string;
}

type DbTransaction = Parameters<Parameters<typeof defaultDb.transaction>[0]>[0];

function normalizeBaselineStatus(status: string): BaselineStatus {
  if ((BASELINE_STATUSES as readonly string[]).includes(status)) {
    return status as BaselineStatus;
  }
  return "pending";
}

function mapStudyScheduleToDTO(row: StudySchedule): StudyScheduleDTO {
  return {
    id: row.id,
    userId: row.userId,
    timezone: row.timezone,
    mondayMinutes: row.mondayMinutes,
    tuesdayMinutes: row.tuesdayMinutes,
    wednesdayMinutes: row.wednesdayMinutes,
    thursdayMinutes: row.thursdayMinutes,
    fridayMinutes: row.fridayMinutes,
    saturdayMinutes: row.saturdayMinutes,
    sundayMinutes: row.sundayMinutes,
    weeklyMinutes: calculateWeeklyMinutes(row),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function parseDiagnosticContextJson(
  raw: string | null,
): DiagnosticBrief | null {
  if (!raw) {
    return null;
  }
  try {
    const parsedJson: unknown = JSON.parse(raw);
    const validated = diagnosticBriefSchema.safeParse(parsedJson);
    if (!validated.success) {
      return null;
    }
    return normalizeDiagnosticBrief(validated.data);
  } catch {
    return null;
  }
}

function serializeDiagnosticContext(
  brief: DiagnosticBrief | null,
): string | null {
  const normalized = normalizeDiagnosticBrief(brief);
  return normalized ? JSON.stringify(normalized) : null;
}

function mapLearningGoalToDTO(row: LearningGoal): LearningGoalDTO {
  return {
    id: row.id,
    userId: row.userId,
    outcome: row.outcome,
    targetDate: row.targetDate,
    currentLevel: row.currentLevel,
    successCriterion: row.successCriterion,
    targetValue: row.targetValue,
    baselineValue: row.baselineValue,
    baselineStatus: normalizeBaselineStatus(row.baselineStatus),
    firstChallenge: row.firstChallenge,
    diagnosticContext: parseDiagnosticContextJson(row.diagnosticContextJson),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

interface GoalMutationSchema<T> {
  safeParse(input: unknown):
    | { success: true; data: T }
    | {
        success: false;
        error: {
          issues: readonly {
            code?: string;
            path: readonly PropertyKey[];
            message?: string;
          }[];
        };
      };
}

function parseGoalMutationInput<T>(
  schema: GoalMutationSchema<T>,
  input: unknown,
  invalidInputMessage: string,
): T {
  const parsed = schema.safeParse(input);
  if (parsed.success) {
    return parsed.data;
  }

  const errorCode = resolveGoalValidationErrorCode(parsed.error.issues);
  if (errorCode === "INVALID_TARGET_DATE") {
    throw new GoalsError(
      "INVALID_TARGET_DATE",
      "Target date must be a valid future YYYY-MM-DD date",
    );
  }
  if (errorCode === "ZERO_WEEKLY_MINUTES") {
    throw new GoalsError(
      "ZERO_WEEKLY_MINUTES",
      "Weekly study minutes must be greater than 0",
    );
  }
  throw new GoalsError("INVALID_INPUT", invalidInputMessage);
}

async function upsertStudyScheduleInTx(
  tx: DbTransaction,
  userId: string,
  schedule: StudyScheduleInput,
): Promise<StudySchedule> {
  const [upserted] = await tx
    .insert(studySchedule)
    .values({
      id: randomUUID(),
      userId,
      timezone: schedule.timezone,
      mondayMinutes: schedule.mondayMinutes,
      tuesdayMinutes: schedule.tuesdayMinutes,
      wednesdayMinutes: schedule.wednesdayMinutes,
      thursdayMinutes: schedule.thursdayMinutes,
      fridayMinutes: schedule.fridayMinutes,
      saturdayMinutes: schedule.saturdayMinutes,
      sundayMinutes: schedule.sundayMinutes,
    })
    .onConflictDoUpdate({
      target: studySchedule.userId,
      set: {
        timezone: schedule.timezone,
        mondayMinutes: schedule.mondayMinutes,
        tuesdayMinutes: schedule.tuesdayMinutes,
        wednesdayMinutes: schedule.wednesdayMinutes,
        thursdayMinutes: schedule.thursdayMinutes,
        fridayMinutes: schedule.fridayMinutes,
        saturdayMinutes: schedule.saturdayMinutes,
        sundayMinutes: schedule.sundayMinutes,
        updatedAt: new Date(),
      },
    })
    .returning();

  return upserted;
}

async function persistLearningGoalTransaction(
  database: typeof defaultDb,
  userId: string,
  data: ParsedLearningGoalInput,
  metadata: {
    baselinePending: boolean;
    weeklyMinutes: number;
    weeksRemaining: number;
    isFeasible: boolean;
  },
): Promise<LearningGoal> {
  return database.transaction(async (tx) => {
    await upsertStudyScheduleInTx(tx, userId, data.studySchedule);

    const [insertedGoal] = await tx
      .insert(learningGoal)
      .values({
        id: randomUUID(),
        userId,
        outcome: data.outcome,
        targetDate: data.targetDate,
        currentLevel: data.currentLevel,
        successCriterion: data.successCriterion,
        targetValue: data.targetValue,
        baselineValue: data.baselineValue,
        baselineStatus: data.baselineStatus,
        firstChallenge: data.firstChallenge,
        diagnosticContextJson: serializeDiagnosticContext(
          data.diagnosticContext,
        ),
      })
      .returning();

    await tx.insert(learningAnalyticsEvent).values({
      id: randomUUID(),
      userId,
      goalId: insertedGoal.id,
      eventType: "diagnostic_completed",
      metadataJson: JSON.stringify(metadata),
    });

    return insertedGoal;
  });
}

async function persistLearningGoalUpdateTransaction(
  database: typeof defaultDb,
  userId: string,
  data: ParsedUpdateLearningGoalInput,
): Promise<{ updatedGoal: LearningGoal; upsertedSchedule: StudySchedule }> {
  return database.transaction(async (tx) => {
    const [updatedGoal] = await tx
      .update(learningGoal)
      .set({
        targetDate: data.targetDate,
        ...(data.diagnosticContext !== undefined
          ? {
              diagnosticContextJson: serializeDiagnosticContext(
                data.diagnosticContext,
              ),
            }
          : {}),
        updatedAt: new Date(),
      })
      .where(
        and(eq(learningGoal.id, data.goalId), eq(learningGoal.userId, userId)),
      )
      .returning();

    if (!updatedGoal) {
      throw new GoalsError("NOT_FOUND", "Learning goal not found");
    }

    const upsertedSchedule = await upsertStudyScheduleInTx(
      tx,
      userId,
      data.studySchedule,
    );

    return { updatedGoal, upsertedSchedule };
  });
}

/**
 * Validates feasibility and atomically upserts the User's Study Schedule, inserts
 * a Learning Goal, and appends a free-text-free `diagnostic_completed` analytics event.
 */
export async function createLearningGoalForUser({
  userId,
  input,
  db = defaultDb,
  today,
}: CreateLearningGoalParams): Promise<LearningGoalDTO> {
  const data = parseGoalMutationInput(
    createLearningGoalInputSchemaForToday(today),
    input,
    "Invalid learning goal input",
  );
  const weeklyMinutes = calculateWeeklyMinutes(data.studySchedule);
  const resolvedToday = today ?? getLocalIsoDate(data.studySchedule.timezone);
  const feasibility = evaluateGoalFeasibility({
    targetDate: data.targetDate,
    weeklyMinutes,
    today: resolvedToday,
  });

  const baselinePending = data.baselineStatus === "pending";

  return withSpan(
    "goals.create_learning_goal",
    {
      userId,
      "goals.weekly_minutes": weeklyMinutes,
      "goals.baseline_pending": baselinePending,
      "goals.feasibility": feasibility.reasonCode,
    },
    async (span) => {
      const insertedGoal = await persistLearningGoalTransaction(
        db,
        userId,
        data,
        {
          baselinePending,
          weeklyMinutes,
          weeksRemaining: feasibility.weeksRemaining,
          isFeasible: feasibility.isFeasible,
        },
      );

      span.setAttribute("goals.goal_id", insertedGoal.id);
      logger.info(
        {
          userId,
          goalId: insertedGoal.id,
          weeklyMinutes,
          baselinePending,
          feasibilityReasonCode: feasibility.reasonCode,
        },
        "Learning goal created",
      );

      return mapLearningGoalToDTO(insertedGoal);
    },
  );
}

/**
 * Validates target date and Study Schedule, verifies ownership inside a transaction,
 * updates the Learning Goal targetDate, and upserts the User's shared Study Schedule.
 */
export async function updateLearningGoalForUser({
  userId,
  input,
  db = defaultDb,
  today,
}: UpdateLearningGoalParams): Promise<{
  goal: LearningGoalDTO;
  studySchedule: StudyScheduleDTO;
}> {
  const data = parseGoalMutationInput(
    updateLearningGoalInputSchemaForToday(today),
    input,
    "Invalid learning goal update input",
  );
  const weeklyMinutes = calculateWeeklyMinutes(data.studySchedule);
  const resolvedToday = today ?? getLocalIsoDate(data.studySchedule.timezone);
  const feasibility = evaluateGoalFeasibility({
    targetDate: data.targetDate,
    weeklyMinutes,
    today: resolvedToday,
  });

  return withSpan(
    "goals.updateLearningGoal",
    {
      userId,
      "goals.goal_id": data.goalId,
      "goals.weekly_minutes": weeklyMinutes,
      "goals.feasibility": feasibility.reasonCode,
    },
    async () => {
      const { updatedGoal, upsertedSchedule } =
        await persistLearningGoalUpdateTransaction(db, userId, data);

      logger.info(
        {
          userId,
          goalId: updatedGoal.id,
          targetDate: updatedGoal.targetDate,
          weeklyMinutes,
          feasibilityReasonCode: feasibility.reasonCode,
        },
        "Learning goal updated",
      );

      return {
        goal: mapLearningGoalToDTO(updatedGoal),
        studySchedule: mapStudyScheduleToDTO(upsertedSchedule),
      };
    },
  );
}

/**
 * Deletes an owned Learning Goal while leaving the User's shared Study Schedule intact.
 */
export async function deleteLearningGoalForUser({
  userId,
  goalId,
  db = defaultDb,
}: DeleteLearningGoalParams): Promise<{ deletedGoalId: string }> {
  const parsed = deleteLearningGoalInputSchema.safeParse({ goalId });
  if (!parsed.success) {
    throw new GoalsError("INVALID_INPUT", "Invalid learning goal ID");
  }

  return withSpan(
    "goals.deleteLearningGoal",
    {
      userId,
      "goals.goal_id": parsed.data.goalId,
    },
    async () => {
      const [deleted] = await db
        .delete(learningGoal)
        .where(
          and(
            eq(learningGoal.id, parsed.data.goalId),
            eq(learningGoal.userId, userId),
          ),
        )
        .returning({ id: learningGoal.id });

      if (!deleted) {
        throw new GoalsError("NOT_FOUND", "Learning goal not found");
      }

      logger.info(
        {
          userId,
          goalId: deleted.id,
        },
        "Learning goal deleted",
      );

      return { deletedGoalId: deleted.id };
    },
  );
}

/**
 * Loads the authenticated User's shared Study Schedule, or null if not yet configured.
 */
export async function getStudyScheduleForUser(
  userId: string,
  deps: GoalsDeps = {},
): Promise<StudyScheduleDTO | null> {
  const database = deps.db ?? defaultDb;
  const [row] = await database
    .select()
    .from(studySchedule)
    .where(eq(studySchedule.userId, userId))
    .limit(1);

  return row ? mapStudyScheduleToDTO(row) : null;
}

/**
 * Lists all Learning Goals owned by the specified User, newest first.
 */
export async function listLearningGoalsForUser(
  userId: string,
  deps: GoalsDeps = {},
): Promise<LearningGoalDTO[]> {
  const database = deps.db ?? defaultDb;
  const rows = await database
    .select()
    .from(learningGoal)
    .where(eq(learningGoal.userId, userId))
    .orderBy(desc(learningGoal.createdAt));

  return rows.map(mapLearningGoalToDTO);
}

export type AnalyticsMetadataValue = string | number | boolean | null;

export interface RecordLearningAnalyticsEventParams extends GoalsDeps {
  userId: string;
  goalId?: string | null;
  eventType: LearningAnalyticsEventType;
  metadata?: Record<string, AnalyticsMetadataValue | undefined>;
}

function serializeAnalyticsMetadata(
  metadata?: Record<string, AnalyticsMetadataValue | undefined>,
): string | null {
  if (!metadata) {
    return null;
  }

  const cleanEntries = Object.entries(metadata).filter(
    (entry): entry is [string, AnalyticsMetadataValue] =>
      entry[1] !== undefined,
  );
  if (cleanEntries.length === 0) {
    return null;
  }

  return JSON.stringify(Object.fromEntries(cleanEntries));
}

/**
 * Appends a free-text-free analytics event with numeric/categorical metadata.
 */
export async function recordLearningAnalyticsEvent({
  userId,
  goalId = null,
  eventType,
  metadata,
  db = defaultDb,
}: RecordLearningAnalyticsEventParams): Promise<void> {
  await db.insert(learningAnalyticsEvent).values({
    id: randomUUID(),
    userId,
    goalId,
    eventType,
    metadataJson: serializeAnalyticsMetadata(metadata),
  });
}
