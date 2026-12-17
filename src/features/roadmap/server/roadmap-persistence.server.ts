import "server-only";

import { randomUUID } from "node:crypto";
import { asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import type { db as defaultDb } from "@/db";
import {
  learningRoadmapChallenge,
  learningRoadmapMilestone,
  type LearningRoadmapChallenge,
  type LearningRoadmapMilestone,
  type LearningRoadmapProposal,
  type NewLearningRoadmapChallenge,
  type NewLearningRoadmapMilestone,
} from "@/db/schema";
import {
  challengeDeliverableSchema,
  challengeStepSchema,
  commonPitfallSchema,
  conceptBriefingSchema,
  milestoneSubSkillSchema,
  roadmapContentSchema,
  selfCheckRubricItemSchema,
  studyResourceSchema,
  workedExampleSchema,
  type RoadmapContent,
  type RoadmapProposalDTO,
} from "@/features/roadmap/roadmap.schemas";

export class RoadmapError extends Error {
  constructor(
    public readonly code:
      | "NOT_FOUND"
      | "IN_PROGRESS"
      | "NOT_READY"
      | "STALE_WEEK"
      | "INVALID_ROADMAP"
      | "CAPACITY_EXCEEDED",
    message: string,
  ) {
    super(message);
  }
}

export type RoadmapDatabase = typeof defaultDb;
export type RoadmapTransaction = Parameters<
  Parameters<RoadmapDatabase["transaction"]>[0]
>[0];
export type RoadmapDbExecutor = RoadmapDatabase | RoadmapTransaction;

const stringArraySchema = z.array(z.string());
const subSkillsArraySchema = z.array(milestoneSubSkillSchema);
const commonPitfallsArraySchema = z.array(commonPitfallSchema);
const stepsArraySchema = z.array(challengeStepSchema);
const rubricArraySchema = z.array(selfCheckRubricItemSchema);
const resourcesArraySchema = z.array(studyResourceSchema);

function parseJsonField<T>(
  raw: string | null,
  schema: z.ZodType<T>,
  label: string,
): T | undefined {
  if (raw === null) return undefined;
  try {
    return schema.parse(JSON.parse(raw));
  } catch {
    throw new RoadmapError("INVALID_ROADMAP", `Invalid stored ${label}`);
  }
}

function mapMilestoneRow(
  row: LearningRoadmapMilestone,
): RoadmapContent["milestones"][number] {
  const topics = parseJsonField(row.topicsJson, stringArraySchema, "topics");
  const exitCriteria = parseJsonField(
    row.exitCriteriaJson,
    stringArraySchema,
    "exitCriteria",
  );
  const subSkills = parseJsonField(
    row.subSkillsJson,
    subSkillsArraySchema,
    "subSkills",
  );
  const prerequisiteMilestoneIds = parseJsonField(
    row.prerequisiteMilestoneIdsJson,
    stringArraySchema,
    "prerequisiteMilestoneIds",
  );

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    ...(row.whyThisPhaseNow !== null
      ? { whyThisPhaseNow: row.whyThisPhaseNow }
      : {}),
    targetDate: row.targetDate,
    ...(row.durationWeeks !== null ? { durationWeeks: row.durationWeeks } : {}),
    ...(row.estimatedHours !== null
      ? { estimatedHours: row.estimatedHours }
      : {}),
    ...(row.competencyGoal !== null
      ? { competencyGoal: row.competencyGoal }
      : {}),
    ...(row.exitProof !== null ? { exitProof: row.exitProof } : {}),
    ...(exitCriteria !== undefined ? { exitCriteria } : {}),
    ...(subSkills !== undefined ? { subSkills } : {}),
    topics: topics ?? [],
    ...(prerequisiteMilestoneIds !== undefined
      ? { prerequisiteMilestoneIds }
      : {}),
  };
}

function mapChallengeRow(
  row: LearningRoadmapChallenge,
): RoadmapContent["challenges"][number] {
  const conceptBriefing = parseJsonField(
    row.conceptBriefingJson,
    conceptBriefingSchema,
    "conceptBriefing",
  );
  const commonPitfalls = parseJsonField(
    row.commonPitfallsJson,
    commonPitfallsArraySchema,
    "commonPitfalls",
  );
  const steps = parseJsonField(row.stepsJson, stepsArraySchema, "steps");
  const deliverable = parseJsonField(
    row.deliverableJson,
    challengeDeliverableSchema,
    "deliverable",
  );
  const workedExample = parseJsonField(
    row.workedExampleJson,
    workedExampleSchema,
    "workedExample",
  );
  const selfCheckRubric = parseJsonField(
    row.selfCheckRubricJson,
    rubricArraySchema,
    "selfCheckRubric",
  );
  const resources = parseJsonField(
    row.resourcesJson,
    resourcesArraySchema,
    "resources",
  );

  return {
    id: row.id,
    milestoneId: row.milestoneId,
    title: row.title,
    date: row.date,
    durationMinutes: row.durationMinutes,
    instructions: row.instructions,
    completionCriterion: row.completionCriterion,
    weekNumber: row.weekNumber,
    dayNumber: row.dayNumber,
    scheduledDateLabel: row.scheduledDateLabel,
    modality: row.modality,
    focusSummary: row.focusSummary,
    jitGenerated: row.jitGenerated,
    completed: row.completed,
    ...(row.completedNote !== null ? { completedNote: row.completedNote } : {}),
    ...(row.whyItMatters !== null ? { whyItMatters: row.whyItMatters } : {}),
    ...(conceptBriefing !== undefined ? { conceptBriefing } : {}),
    ...(commonPitfalls !== undefined ? { commonPitfalls } : {}),
    ...(steps !== undefined ? { steps } : {}),
    ...(deliverable !== undefined ? { deliverable } : {}),
    ...(row.hint !== null ? { hint: row.hint } : {}),
    ...(workedExample !== undefined ? { workedExample } : {}),
    ...(selfCheckRubric !== undefined ? { selfCheckRubric } : {}),
    ...(resources !== undefined ? { resources } : {}),
    ...(row.isReferenceChallenge ? { isReferenceChallenge: true } : {}),
  };
}

/** Hydrate proposal rows together with ordered relational milestones and challenges. */
export async function hydrateProposalDTOs(
  executor: RoadmapDbExecutor,
  proposals: LearningRoadmapProposal[],
): Promise<RoadmapProposalDTO[]> {
  if (proposals.length === 0) return [];
  const proposalIds = proposals.map((proposal) => proposal.id);

  const [milestoneRows, challengeRows] = await Promise.all([
    executor
      .select()
      .from(learningRoadmapMilestone)
      .where(inArray(learningRoadmapMilestone.proposalId, proposalIds))
      .orderBy(
        asc(learningRoadmapMilestone.orderIndex),
        asc(learningRoadmapMilestone.id),
      ),
    executor
      .select()
      .from(learningRoadmapChallenge)
      .where(inArray(learningRoadmapChallenge.proposalId, proposalIds))
      .orderBy(
        asc(learningRoadmapChallenge.orderIndex),
        asc(learningRoadmapChallenge.id),
      ),
  ]);

  const milestonesByProposal = new Map<string, RoadmapContent["milestones"]>();
  for (const row of milestoneRows) {
    const list = milestonesByProposal.get(row.proposalId) ?? [];
    list.push(mapMilestoneRow(row));
    milestonesByProposal.set(row.proposalId, list);
  }

  const challengesByProposal = new Map<string, RoadmapContent["challenges"]>();
  for (const row of challengeRows) {
    const list = challengesByProposal.get(row.proposalId) ?? [];
    list.push(mapChallengeRow(row));
    challengesByProposal.set(row.proposalId, list);
  }

  return proposals.map((proposal) => ({
    id: proposal.id,
    goalId: proposal.goalId,
    status:
      proposal.status === "active" || proposal.status === "archived"
        ? "completed"
        : (proposal.status as RoadmapProposalDTO["status"]),
    isActive: proposal.status === "active",
    weekStart: proposal.weekStart,
    timezone: proposal.timezone,
    progressDayIndex: proposal.progressDayIndex,
    finalProofTaken: proposal.finalProofTaken,
    finalProofScore: proposal.finalProofScore,
    ...(proposal.pedagogicalSummary !== null
      ? { pedagogicalSummary: proposal.pedagogicalSummary }
      : {}),
    milestones: milestonesByProposal.get(proposal.id) ?? [],
    challenges: challengesByProposal.get(proposal.id) ?? [],
  }));
}

export async function hydrateProposalDTO(
  executor: RoadmapDbExecutor,
  proposal: LearningRoadmapProposal,
): Promise<RoadmapProposalDTO> {
  const [dto] = await hydrateProposalDTOs(executor, [proposal]);
  return dto;
}

function buildMilestoneIdMap(
  milestones: RoadmapContent["milestones"],
  existingMilestoneIds: Set<string>,
  regenerateIds: boolean,
): Map<string, string> {
  const milestoneIdMap = new Map<string, string>();
  for (const milestone of milestones) {
    if (milestoneIdMap.has(milestone.id)) {
      throw new RoadmapError("INVALID_ROADMAP", "Duplicate milestone IDs");
    }
    const nextId =
      !regenerateIds && existingMilestoneIds.has(milestone.id)
        ? milestone.id
        : randomUUID();
    milestoneIdMap.set(milestone.id, nextId);
  }
  for (const milestone of milestones) {
    for (const prereqId of milestone.prerequisiteMilestoneIds ?? []) {
      if (prereqId === milestone.id || !milestoneIdMap.has(prereqId)) {
        throw new RoadmapError(
          "INVALID_ROADMAP",
          "Invalid prerequisite milestone reference",
        );
      }
    }
  }
  return milestoneIdMap;
}

function toMilestoneInsertRows(
  proposalId: string,
  milestones: RoadmapContent["milestones"],
  milestoneIdMap: Map<string, string>,
): NewLearningRoadmapMilestone[] {
  return milestones.map((milestone, orderIndex) => ({
    id: milestoneIdMap.get(milestone.id)!,
    proposalId,
    orderIndex,
    title: milestone.title,
    description: milestone.description,
    whyThisPhaseNow: milestone.whyThisPhaseNow ?? null,
    targetDate: milestone.targetDate,
    durationWeeks: milestone.durationWeeks ?? null,
    estimatedHours: milestone.estimatedHours ?? null,
    competencyGoal: milestone.competencyGoal ?? null,
    exitProof: milestone.exitProof ?? null,
    exitCriteriaJson: milestone.exitCriteria
      ? JSON.stringify(milestone.exitCriteria)
      : null,
    subSkillsJson: milestone.subSkills
      ? JSON.stringify(milestone.subSkills)
      : null,
    topicsJson: JSON.stringify(milestone.topics),
    prerequisiteMilestoneIdsJson: milestone.prerequisiteMilestoneIds
      ? JSON.stringify(
          milestone.prerequisiteMilestoneIds.map((id) =>
            milestoneIdMap.get(id)!,
          ),
        )
      : null,
  }));
}

function toChallengeInsertRows(
  proposalId: string,
  challenges: RoadmapContent["challenges"],
  milestoneIdMap: Map<string, string>,
  existingChallengeIds: Set<string>,
  regenerateIds: boolean,
): NewLearningRoadmapChallenge[] {
  const seenChallengeIds = new Set<string>();
  return challenges.map((challenge, orderIndex) => {
    if (seenChallengeIds.has(challenge.id)) {
      throw new RoadmapError("INVALID_ROADMAP", "Duplicate challenge IDs");
    }
    seenChallengeIds.add(challenge.id);
    const mappedMilestoneId = milestoneIdMap.get(challenge.milestoneId);
    if (!mappedMilestoneId) {
      throw new RoadmapError(
        "INVALID_ROADMAP",
        "Challenge references unknown milestone",
      );
    }
    return {
      id:
        !regenerateIds && existingChallengeIds.has(challenge.id)
          ? challenge.id
          : randomUUID(),
      proposalId,
      milestoneId: mappedMilestoneId,
      orderIndex,
      weekNumber: challenge.weekNumber ?? 1,
      dayNumber: challenge.dayNumber ?? orderIndex + 1,
      scheduledDateLabel: challenge.scheduledDateLabel ?? "",
      modality: challenge.modality ?? "practice",
      focusSummary: challenge.focusSummary ?? "",
      jitGenerated: challenge.jitGenerated ?? true,
      completed: challenge.completed ?? false,
      completedNote: challenge.completedNote ?? null,
      title: challenge.title,
      date: challenge.date,
      durationMinutes: challenge.durationMinutes,
      instructions: challenge.instructions,
      completionCriterion: challenge.completionCriterion,
      whyItMatters: challenge.whyItMatters ?? null,
      conceptBriefingJson: challenge.conceptBriefing
        ? JSON.stringify(challenge.conceptBriefing)
        : null,
      commonPitfallsJson: challenge.commonPitfalls
        ? JSON.stringify(challenge.commonPitfalls)
        : null,
      stepsJson: challenge.steps ? JSON.stringify(challenge.steps) : null,
      deliverableJson: challenge.deliverable
        ? JSON.stringify(challenge.deliverable)
        : null,
      hint: challenge.hint ?? null,
      workedExampleJson: challenge.workedExample
        ? JSON.stringify(challenge.workedExample)
        : null,
      selfCheckRubricJson: challenge.selfCheckRubric
        ? JSON.stringify(challenge.selfCheckRubric)
        : null,
      resourcesJson: challenge.resources
        ? JSON.stringify(challenge.resources)
        : null,
      isReferenceChallenge: challenge.isReferenceChallenge ?? false,
    };
  });
}

/**
 * Replace a proposal's relational milestones and challenges inside a transaction.
 * Client/draft milestone IDs are mapped to Postgres UUIDs and remapped on challenges and prerequisites.
 */
export async function replaceProposalContent(
  executor: RoadmapDbExecutor,
  params: {
    proposalId: string;
    content: RoadmapContent;
    regenerateIds?: boolean;
  },
): Promise<{ milestoneIdMap: Map<string, string> }> {
  const parsed = roadmapContentSchema.parse(params.content);
  const regenerateIds = params.regenerateIds ?? false;
  const existingMilestoneIds = new Set<string>();
  const existingChallengeIds = new Set<string>();

  if (!regenerateIds) {
    const [existingMilestones, existingChallenges] = await Promise.all([
      executor
        .select({ id: learningRoadmapMilestone.id })
        .from(learningRoadmapMilestone)
        .where(eq(learningRoadmapMilestone.proposalId, params.proposalId)),
      executor
        .select({ id: learningRoadmapChallenge.id })
        .from(learningRoadmapChallenge)
        .where(eq(learningRoadmapChallenge.proposalId, params.proposalId)),
    ]);
    for (const row of existingMilestones) existingMilestoneIds.add(row.id);
    for (const row of existingChallenges) existingChallengeIds.add(row.id);
  }

  const milestoneIdMap = buildMilestoneIdMap(
    parsed.milestones,
    existingMilestoneIds,
    regenerateIds,
  );
  const milestoneRows = toMilestoneInsertRows(
    params.proposalId,
    parsed.milestones,
    milestoneIdMap,
  );
  const challengeRows = toChallengeInsertRows(
    params.proposalId,
    parsed.challenges,
    milestoneIdMap,
    existingChallengeIds,
    regenerateIds,
  );

  await executor
    .delete(learningRoadmapChallenge)
    .where(eq(learningRoadmapChallenge.proposalId, params.proposalId));
  await executor
    .delete(learningRoadmapMilestone)
    .where(eq(learningRoadmapMilestone.proposalId, params.proposalId));
  await executor.insert(learningRoadmapMilestone).values(milestoneRows);
  if (challengeRows.length > 0) {
    await executor.insert(learningRoadmapChallenge).values(challengeRows);
  }

  return { milestoneIdMap };
}
