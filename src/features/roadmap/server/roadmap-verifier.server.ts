import "server-only";

import { isIPv4, isIPv6 } from "node:net";
import {
  isValidIsoCalendarDate,
  type BaselineStatus,
  type DailyMinutesFields,
} from "@/features/goals/goals.schemas";
import type { RoadmapContent } from "@/features/roadmap/roadmap.schemas";
import type {
  ChallengeDesignOutput,
  MilestoneArchitectItem,
  MilestoneArchitectOutput,
  RoadmapCriticDefect,
} from "@/features/roadmap/roadmap-ai.schemas";

const URL_CHECK_TIMEOUT_MS = 2500;
const MAX_CURATED_SOURCES = 12;

export interface CuratedSourceCandidate {
  url: string;
  title?: string | null;
  sourceType?: string;
}

export interface CuratedResource {
  url: string;
  title: string;
}

export interface NormalizedStudyResource {
  title: string;
  url: string | null;
  sourceType: string;
  verifiedByWebSearch: boolean;
  focusSection: string;
  whyReadThis: string;
  searchQuery: string;
}

export interface NormalizedChallengeDesign extends Omit<
  ChallengeDesignOutput,
  "resources"
> {
  resources: NormalizedStudyResource[];
}

function isPrivateOrReservedIpv4(hostname: string): boolean {
  const octets = hostname.split(".").map((part) => Number(part));
  if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n))) {
    return true;
  }
  const [a, b] = octets;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  if (a === 169 && b === 254) return true; // Link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // Private 172.16.0.0/12
  if (a === 192 && b === 168) return true; // Private 192.168.0.0/16
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isPrivateOrReservedIpv6(rawHost: string): boolean {
  const host = rawHost.toLowerCase();
  if (host === "::" || host === "::1" || host === "0:0:0:0:0:0:0:1") {
    return true;
  }
  if (host.startsWith("fc") || host.startsWith("fd")) return true; // ULA fc00::/7
  if (
    host.startsWith("fe8") ||
    host.startsWith("fe9") ||
    host.startsWith("fea") ||
    host.startsWith("feb")
  ) {
    return true; // Link-local fe80::/10
  }
  if (host.startsWith("::ffff:")) {
    const mapped = host.slice("::ffff:".length);
    if (isIPv4(mapped)) {
      return isPrivateOrReservedIpv4(mapped);
    }
    const parts = mapped.split(":");
    if (parts.length === 2) {
      const hi = Number.parseInt(parts[0], 16);
      const lo = Number.parseInt(parts[1], 16);
      if (Number.isFinite(hi) && Number.isFinite(lo)) {
        const ipv4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
        return isPrivateOrReservedIpv4(ipv4);
      }
    }
  }
  return false;
}

/**
 * Validates that a URL uses HTTPS, has no embedded credentials, and targets
 * a public host (blocking loopback, link-local, metadata, and private IP ranges).
 */
export function isSafePublicHttpsUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed !== rawUrl) return false;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:") return false;
  if (parsed.username !== "" || parsed.password !== "") return false;

  const rawHost = parsed.hostname.toLowerCase();
  if (!rawHost) return false;

  const unbracketed =
    rawHost.startsWith("[") && rawHost.endsWith("]")
      ? rawHost.slice(1, -1)
      : rawHost;

  if (
    unbracketed === "localhost" ||
    unbracketed.endsWith(".localhost") ||
    unbracketed.endsWith(".local") ||
    unbracketed.endsWith(".internal") ||
    unbracketed.endsWith(".arpa")
  ) {
    return false;
  }

  if (isIPv4(unbracketed)) {
    return !isPrivateOrReservedIpv4(unbracketed);
  }
  if (isIPv6(unbracketed)) {
    return !isPrivateOrReservedIpv6(unbracketed);
  }

  return unbracketed.includes(".");
}

export async function defaultCheckUrlReachable(
  rawUrl: string,
): Promise<boolean> {
  if (!isSafePublicHttpsUrl(rawUrl)) return false;

  const probe = async (method: "HEAD" | "GET"): Promise<Response> =>
    fetch(rawUrl, {
      method,
      redirect: "manual",
      signal: AbortSignal.timeout(URL_CHECK_TIMEOUT_MS),
    });

  try {
    let response = await probe("HEAD");
    if (response.status === 405) {
      await response.body?.cancel().catch(() => undefined);
      response = await probe("GET");
    }

    try {
      if (response.status >= 200 && response.status < 300) {
        return true;
      }

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) return false;
        const resolved = new URL(location, rawUrl).href;
        return isSafePublicHttpsUrl(resolved);
      }

      return false;
    } finally {
      await response.body?.cancel().catch(() => undefined);
    }
  } catch {
    return false;
  }
}

/**
 * Deduplicates and validates curated URL citations using SSRF protection
 * and an injectable HTTP reachability check.
 */
export async function filterAndCheckCuratedSources(
  candidates: readonly CuratedSourceCandidate[],
  deps?: { checkUrlReachable?: (url: string) => Promise<boolean> },
): Promise<{ resources: CuratedResource[]; verifiedUrls: string[] }> {
  const checkUrlReachable = deps?.checkUrlReachable ?? defaultCheckUrlReachable;
  const seen = new Set<string>();
  const safeCandidates: CuratedResource[] = [];

  for (const candidate of candidates) {
    if (candidate.sourceType && candidate.sourceType !== "url") continue;
    const rawUrl = candidate.url.trim();
    if (!isSafePublicHttpsUrl(rawUrl)) continue;
    if (seen.has(rawUrl)) continue;
    seen.add(rawUrl);
    safeCandidates.push({
      url: rawUrl,
      title: candidate.title?.trim() || rawUrl,
    });
    if (safeCandidates.length >= MAX_CURATED_SOURCES) break;
  }

  const checks = await Promise.all(
    safeCandidates.map(async (item) => ({
      item,
      ok: await checkUrlReachable(item.url),
    })),
  );

  const resources = checks
    .filter((entry) => entry.ok)
    .map((entry) => entry.item);
  return {
    resources,
    verifiedUrls: resources.map((item) => item.url),
  };
}

function computeAvailableHoursInRange(
  today: string,
  targetDate: string,
  schedule: DailyMinutesFields,
): number {
  if (
    !isValidIsoCalendarDate(today) ||
    !isValidIsoCalendarDate(targetDate) ||
    targetDate < today
  ) {
    return 0;
  }
  const start = new Date(`${today}T00:00:00.000Z`);
  const end = new Date(`${targetDate}T00:00:00.000Z`);
  const totalDays =
    Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1;
  const minutesByIsoDay = [
    schedule.mondayMinutes,
    schedule.tuesdayMinutes,
    schedule.wednesdayMinutes,
    schedule.thursdayMinutes,
    schedule.fridayMinutes,
    schedule.saturdayMinutes,
    schedule.sundayMinutes,
  ];
  const fullWeeks = Math.floor(totalDays / 7);
  const remainderDays = totalDays % 7;
  const weeklyMinutes = minutesByIsoDay.reduce((sum, m) => sum + m, 0);
  let totalMinutes = fullWeeks * weeklyMinutes;

  const startDay = (start.getUTCDay() + 6) % 7;
  for (let offset = 0; offset < remainderDays; offset += 1) {
    totalMinutes += minutesByIsoDay[(startDay + offset) % 7];
  }
  return totalMinutes / 60;
}

function hasPrerequisiteCycle(
  milestones: readonly MilestoneArchitectItem[],
): boolean {
  const byId = new Map(
    milestones.map((m) => [m.tempId, m.prerequisiteTempIds]),
  );
  const state = new Map<string, "visiting" | "visited">();

  const visit = (id: string): boolean => {
    const current = state.get(id);
    if (current === "visiting") return true;
    if (current === "visited") return false;
    state.set(id, "visiting");
    for (const prereq of byId.get(id) ?? []) {
      if (byId.has(prereq) && visit(prereq)) return true;
    }
    state.set(id, "visited");
    return false;
  };

  return milestones.some((m) => visit(m.tempId));
}

function validateMilestonePedagogy(
  milestone: MilestoneArchitectItem,
  defects: RoadmapCriticDefect[],
): void {
  if (
    milestone.subSkills.length === 0 ||
    milestone.subSkills.some(
      (s) =>
        !s.topic.trim() ||
        !s.whatYouWillMaster.trim() ||
        !s.commonMistake.trim(),
    )
  ) {
    defects.push({
      challengeIndex: null,
      field: "subSkills",
      issue: `Milestone ${milestone.tempId} must define non-empty subSkills`,
      repairInstruction:
        "Add concrete subSkills with topic, mastery, and commonMistake.",
    });
  }

  if (
    milestone.exitCriteria.length === 0 ||
    milestone.exitCriteria.some((c) => !c.trim())
  ) {
    defects.push({
      challengeIndex: null,
      field: "exitCriteria",
      issue: `Milestone ${milestone.tempId} must define non-empty exitCriteria`,
      repairInstruction: "Add objective exit criteria for the milestone.",
    });
  }
}

function validateSingleMilestone(
  milestone: MilestoneArchitectItem,
  index: number,
  allMilestones: readonly MilestoneArchitectItem[],
  params: { today: string; targetDate: string },
  seenIds: Set<string>,
  defects: RoadmapCriticDefect[],
): number {
  if (!milestone.tempId.trim() || seenIds.has(milestone.tempId)) {
    defects.push({
      challengeIndex: null,
      field: "tempId",
      issue: `Duplicate or empty milestone tempId at index ${index}`,
      repairInstruction: "Assign unique non-empty tempId values.",
    });
  } else {
    seenIds.add(milestone.tempId);
  }

  if (
    !isValidIsoCalendarDate(milestone.targetDate) ||
    milestone.targetDate < params.today ||
    milestone.targetDate > params.targetDate ||
    (index > 0 && milestone.targetDate < allMilestones[index - 1].targetDate)
  ) {
    defects.push({
      challengeIndex: null,
      field: "targetDate",
      issue: `Milestone ${milestone.tempId} has invalid or out-of-order targetDate`,
      repairInstruction: `Keep milestone dates monotonic between ${params.today} and ${params.targetDate}.`,
    });
  }

  if (
    !Number.isFinite(milestone.durationWeeks) ||
    Math.round(milestone.durationWeeks) < 1
  ) {
    defects.push({
      challengeIndex: null,
      field: "durationWeeks",
      issue: `Milestone ${milestone.tempId} durationWeeks must be >= 1`,
      repairInstruction: "Set durationWeeks to a positive integer.",
    });
  }

  const roundedHours = Math.round(milestone.estimatedHours);
  if (!Number.isFinite(milestone.estimatedHours) || roundedHours < 1) {
    defects.push({
      challengeIndex: null,
      field: "estimatedHours",
      issue: `Milestone ${milestone.tempId} estimatedHours must be >= 1`,
      repairInstruction: "Set estimatedHours to a positive integer.",
    });
  }

  validateMilestonePedagogy(milestone, defects);

  return Number.isFinite(milestone.estimatedHours) && roundedHours >= 1
    ? roundedHours
    : 0;
}

/**
 * Deterministic topology check for Stage 1 Architect milestones:
 * verifies acyclic prerequisite DAG, bounded chronological dates, non-empty
 * sub-skills & exit criteria, and feasibility against the recurring weekly budget.
 */
export function verifyMilestonesTopology(
  output: MilestoneArchitectOutput,
  params: {
    today: string;
    targetDate: string;
    schedule: DailyMinutesFields;
  },
): { ok: boolean; defects: RoadmapCriticDefect[] } {
  const defects: RoadmapCriticDefect[] = [];
  if (!output.pedagogicalSummary.trim()) {
    defects.push({
      challengeIndex: null,
      field: "pedagogicalSummary",
      issue: "pedagogicalSummary must not be empty",
      repairInstruction: "Provide a concise pedagogical arc summary.",
    });
  }

  if (output.milestones.length === 0) {
    defects.push({
      challengeIndex: null,
      field: "milestones",
      issue: "At least one milestone is required",
      repairInstruction: "Generate at least one milestone leading to the goal.",
    });
    return { ok: false, defects };
  }

  const ids = new Set<string>();
  const totalEstimatedHours = output.milestones.reduce(
    (sum, milestone, index) =>
      sum +
      validateSingleMilestone(
        milestone,
        index,
        output.milestones,
        params,
        ids,
        defects,
      ),
    0,
  );

  const hasInvalidPrereqRef = output.milestones.some((milestone) =>
    milestone.prerequisiteTempIds.some(
      (prereq) => prereq === milestone.tempId || !ids.has(prereq),
    ),
  );
  if (hasInvalidPrereqRef || hasPrerequisiteCycle(output.milestones)) {
    defects.push({
      challengeIndex: null,
      field: "prerequisiteTempIds",
      issue: "Milestone prerequisite graph contains cycles or unknown IDs",
      repairInstruction:
        "Ensure prerequisiteTempIds reference earlier valid milestones without cycles.",
    });
  }

  const availableHours = computeAvailableHoursInRange(
    params.today,
    params.targetDate,
    params.schedule,
  );
  if (
    availableHours > 0 &&
    totalEstimatedHours > Math.max(availableHours * 1.25, 2)
  ) {
    defects.push({
      challengeIndex: null,
      field: "estimatedHours",
      issue: `Total estimatedHours (${totalEstimatedHours}h) exceeds recurring schedule budget (${availableHours.toFixed(1)}h)`,
      repairInstruction:
        "Scale milestone estimatedHours to fit the learner's recurring weekly budget.",
    });
  }

  return { ok: defects.length === 0, defects };
}

export function normalizeStepMinutes<T extends { minutes: number }>(
  steps: readonly T[],
  durationMinutes: number,
): T[] {
  if (steps.length === 0 || durationMinutes < steps.length) {
    return steps.map((step) => ({
      ...step,
      minutes: Math.max(1, Math.round(step.minutes)),
    }));
  }

  const weights = steps.map((s) =>
    Number.isFinite(s.minutes) && s.minutes > 0 ? s.minutes : 1,
  );
  const weightSum = weights.reduce((acc, value) => acc + value, 0);
  const scaled = weights.map((weight) =>
    Math.max(1, Math.floor((weight / weightSum) * durationMinutes)),
  );

  let currentSum = scaled.reduce((acc, value) => acc + value, 0);
  while (currentSum < durationMinutes) {
    let targetIndex = scaled.length - 1;
    let bestRemainder = -Infinity;
    for (let i = 0; i < weights.length; i += 1) {
      const exact = (weights[i] / weightSum) * durationMinutes;
      const remainder = exact - scaled[i];
      if (remainder > bestRemainder) {
        bestRemainder = remainder;
        targetIndex = i;
      }
    }
    scaled[targetIndex] += 1;
    currentSum += 1;
  }

  while (currentSum > durationMinutes) {
    let targetIndex = -1;
    let maxVal = 1;
    for (let i = 0; i < scaled.length; i += 1) {
      if (scaled[i] > maxVal) {
        maxVal = scaled[i];
        targetIndex = i;
      }
    }
    if (targetIndex === -1) break;
    scaled[targetIndex] -= 1;
    currentSum -= 1;
  }

  return steps.map((step, index) => ({
    ...step,
    minutes: scaled[index],
  }));
}

function normalizeResources(
  resources: ChallengeDesignOutput["resources"],
  fallbackTitle: string,
  allowedUrls: ReadonlySet<string>,
): NormalizedStudyResource[] {
  return resources.map((resource) => {
    const candidateUrl = resource.url?.trim() ?? null;
    const isVerified =
      candidateUrl !== null &&
      allowedUrls.has(candidateUrl) &&
      isSafePublicHttpsUrl(candidateUrl);

    return {
      title: resource.title.trim() || fallbackTitle,
      url: isVerified ? candidateUrl : null,
      sourceType: resource.sourceType.trim() || "article",
      verifiedByWebSearch: isVerified,
      focusSection: resource.focusSection.trim() || resource.title.trim(),
      whyReadThis: resource.whyReadThis.trim() || resource.title.trim(),
      searchQuery:
        resource.searchQuery.trim() || resource.title.trim() || fallbackTitle,
    };
  });
}

function normalizeTopicText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function repeatsMasteredTopicAsNewContent(
  challenge: ChallengeDesignOutput,
  normalizedMasteredTopics: readonly string[],
): boolean {
  if (challenge.isReferenceChallenge || normalizedMasteredTopics.length === 0) {
    return false;
  }
  const titles = [
    normalizeTopicText(challenge.title),
    normalizeTopicText(challenge.conceptBriefing.title),
  ];
  const introPrefixes = [
    "learn ",
    "intro to ",
    "introduction to ",
    "basics of ",
    "fundamentals of ",
    "aprender ",
    "introdução a ",
    "introducao a ",
    "fundamentos de ",
    "fundamentos do ",
    "fundamentos da ",
    "básico de ",
    "basico de ",
  ];

  return normalizedMasteredTopics.some((topic) =>
    titles.some(
      (title) =>
        title === topic ||
        introPrefixes.some((prefix) => title === `${prefix}${topic}`),
    ),
  );
}

function hasShallowPedagogicalFields(
  normalized: NormalizedChallengeDesign,
): boolean {
  return (
    !normalized.title.trim() ||
    !normalized.instructions.trim() ||
    !normalized.completionCriterion.trim() ||
    !normalized.whyItMatters.trim() ||
    !normalized.hint.trim() ||
    !normalized.conceptBriefing.title.trim() ||
    !normalized.conceptBriefing.explanation.trim() ||
    !normalized.conceptBriefing.mentalModelSummary.trim() ||
    !normalized.deliverable.artifact.trim() ||
    normalized.deliverable.constraints.length === 0 ||
    normalized.commonPitfalls.length === 0 ||
    !normalized.workedExample.codeOrSample.trim() ||
    normalized.workedExample.walkthrough.length === 0 ||
    normalized.selfCheckRubric.length === 0
  );
}

function validateChallengeScheduleFit(params: {
  normalized: NormalizedChallengeDesign;
  index: number;
  initialCapacity: ReadonlyMap<string, number>;
  remainingCapacity: Map<string, number>;
  targetDate: string;
  defects: RoadmapCriticDefect[];
}): void {
  const {
    normalized,
    index,
    initialCapacity,
    remainingCapacity,
    targetDate,
    defects,
  } = params;
  const dayInitial = initialCapacity.get(normalized.date);
  if (
    dayInitial === undefined ||
    dayInitial <= 0 ||
    normalized.date > targetDate
  ) {
    defects.push({
      challengeIndex: index,
      field: "date",
      issue: `Date ${normalized.date} has no open capacity in the current week`,
      repairInstruction:
        "Move challenge to an open date in remainingDays with positive minutes.",
    });
    return;
  }

  const left = remainingCapacity.get(normalized.date) ?? 0;
  if (normalized.durationMinutes > left) {
    defects.push({
      challengeIndex: index,
      field: "durationMinutes",
      issue: `Duration ${normalized.durationMinutes}m exceeds remaining daily capacity (${left}m) on ${normalized.date}`,
      repairInstruction: `Reduce durationMinutes to <= ${left} or move to another open slot.`,
    });
    return;
  }

  remainingCapacity.set(normalized.date, left - normalized.durationMinutes);
}

function validateAndCollectChallengeDefects(params: {
  rawChallenge: ChallengeDesignOutput;
  normalized: NormalizedChallengeDesign;
  index: number;
  milestoneIds: ReadonlySet<string>;
  initialCapacity: ReadonlyMap<string, number>;
  remainingCapacity: Map<string, number>;
  targetDate: string;
  normalizedMasteredTopics: readonly string[];
  defects: RoadmapCriticDefect[];
}): void {
  const {
    rawChallenge,
    normalized,
    index,
    milestoneIds,
    initialCapacity,
    remainingCapacity,
    targetDate,
    normalizedMasteredTopics,
    defects,
  } = params;

  if (!milestoneIds.has(normalized.milestoneTempId)) {
    defects.push({
      challengeIndex: index,
      field: "milestoneTempId",
      issue: `Unknown milestoneTempId "${normalized.milestoneTempId}"`,
      repairInstruction: "Reference an existing milestone tempId from Stage 1.",
    });
  }

  validateChallengeScheduleFit({
    normalized,
    index,
    initialCapacity,
    remainingCapacity,
    targetDate,
    defects,
  });

  if (
    normalized.steps.length === 0 ||
    normalized.steps.reduce((sum, step) => sum + step.minutes, 0) !==
      normalized.durationMinutes
  ) {
    defects.push({
      challengeIndex: index,
      field: "steps",
      issue: "Steps must be non-empty and sum to durationMinutes",
      repairInstruction:
        "Provide concrete timed steps whose minutes sum to durationMinutes.",
    });
  }

  if (hasShallowPedagogicalFields(normalized)) {
    defects.push({
      challengeIndex: index,
      field: "pedagogicalDepth",
      issue: "Challenge is missing required pedagogical depth fields",
      repairInstruction:
        "Populate briefing, pitfalls, steps, deliverable constraints, hint, workedExample, and rubric.",
    });
  }

  if (
    repeatsMasteredTopicAsNewContent(rawChallenge, normalizedMasteredTopics)
  ) {
    defects.push({
      challengeIndex: index,
      field: "title",
      issue: `Challenge "${normalized.title}" repeats a topic already in masteredTopics`,
      repairInstruction:
        "Advance to unmastered skills or frame as a diagnostic/application check.",
    });
  }
}

function normalizeChallengeDesign(
  rawChallenge: ChallengeDesignOutput,
  allowedUrls: ReadonlySet<string>,
): NormalizedChallengeDesign {
  const durationMinutes = Math.max(
    1,
    Math.round(
      Number.isFinite(rawChallenge.durationMinutes)
        ? rawChallenge.durationMinutes
        : 1,
    ),
  );
  return {
    ...rawChallenge,
    durationMinutes,
    steps: normalizeStepMinutes(rawChallenge.steps, durationMinutes),
    resources: normalizeResources(
      rawChallenge.resources,
      rawChallenge.title,
      allowedUrls,
    ),
  };
}

/**
 * Deterministic Stage 3 Symbolic Verifier:
 * - Normalizes step minutes so `sum(steps[].minutes) === durationMinutes`
 * - Strips any URL not strictly present in Stage 2a's curated catalog (`url = null, verifiedByWebSearch = false`)
 * - Enforces open `remainingDays` window and shared capacity
 * - Enforces `baselineStatus === "pending"` diagnostic Reference Challenge #1
 * - Detects empty/shallow pedagogical fields and `masteredTopics` repetition
 */
export function verifyAndNormalizeWeek(params: {
  challenges: readonly ChallengeDesignOutput[];
  milestones: readonly MilestoneArchitectItem[];
  remainingDays: readonly { date: string; minutes: number }[];
  targetDate: string;
  baselineStatus: BaselineStatus;
  masteredTopics: readonly string[];
  verifiedUrls: readonly string[];
}): {
  ok: boolean;
  defects: RoadmapCriticDefect[];
  normalizedChallenges: NormalizedChallengeDesign[];
} {
  const allowedUrls = new Set(params.verifiedUrls);
  const milestoneIds = new Set(params.milestones.map((m) => m.tempId));
  const initialCapacity = new Map(
    params.remainingDays.map((day) => [day.date, day.minutes]),
  );
  const remainingCapacity = new Map(initialCapacity);
  const normalizedMasteredTopics = params.masteredTopics
    .map(normalizeTopicText)
    .filter((topic) => topic.length > 0);

  const defects: RoadmapCriticDefect[] = [];
  const normalizedChallenges: NormalizedChallengeDesign[] = [];

  if (
    params.remainingDays.some((day) => day.minutes > 0) &&
    params.challenges.length === 0
  ) {
    defects.push({
      challengeIndex: null,
      field: "challenges",
      issue: "At least one challenge is required when open study time exists",
      repairInstruction: "Schedule concrete challenges inside open week slots.",
    });
  }

  params.challenges.forEach((rawChallenge, index) => {
    const normalized = normalizeChallengeDesign(rawChallenge, allowedUrls);
    normalizedChallenges.push(normalized);

    validateAndCollectChallengeDefects({
      rawChallenge,
      normalized,
      index,
      milestoneIds,
      initialCapacity,
      remainingCapacity,
      targetDate: params.targetDate,
      normalizedMasteredTopics,
      defects,
    });
  });

  if (
    params.baselineStatus === "pending" &&
    normalizedChallenges.length > 0 &&
    !normalizedChallenges[0].isReferenceChallenge
  ) {
    defects.push({
      challengeIndex: 0,
      field: "isReferenceChallenge",
      issue:
        "Challenge #1 must be marked isReferenceChallenge=true when baselineStatus is pending",
      repairInstruction:
        "Set isReferenceChallenge=true on Challenge #1 and calibrate it as an initial diagnostic check.",
    });
  }

  return {
    ok: defects.length === 0,
    defects,
    normalizedChallenges,
  };
}

function toPersistedMilestone(
  milestone: MilestoneArchitectItem,
): RoadmapContent["milestones"][number] {
  return {
    id: milestone.tempId,
    title: milestone.title.trim(),
    description: milestone.description.trim(),
    whyThisPhaseNow: milestone.whyThisPhaseNow.trim(),
    targetDate: milestone.targetDate,
    durationWeeks: Math.max(1, Math.round(milestone.durationWeeks)),
    estimatedHours: Math.max(1, Math.round(milestone.estimatedHours)),
    competencyGoal: milestone.competencyGoal.trim(),
    exitProof: milestone.exitProof.trim(),
    exitCriteria: milestone.exitCriteria.map((item) => item.trim()),
    subSkills: milestone.subSkills.map((skill) => ({
      topic: skill.topic.trim(),
      whatYouWillMaster: skill.whatYouWillMaster.trim(),
      commonMistake: skill.commonMistake.trim(),
    })),
    topics: milestone.subSkills.map((skill) => skill.topic.trim()),
    prerequisiteMilestoneIds: milestone.prerequisiteTempIds,
  };
}

function toPersistedChallenge(
  challenge: NormalizedChallengeDesign,
  index: number,
): RoadmapContent["challenges"][number] {
  return {
    id: `challenge-${index + 1}`,
    milestoneId: challenge.milestoneTempId,
    title: challenge.title.trim(),
    date: challenge.date,
    durationMinutes: challenge.durationMinutes,
    instructions: challenge.instructions.trim(),
    completionCriterion: challenge.completionCriterion.trim(),
    whyItMatters: challenge.whyItMatters.trim(),
    conceptBriefing: {
      summary: challenge.conceptBriefing.explanation.trim(),
      mentalModel: challenge.conceptBriefing.mentalModelSummary.trim(),
      keyTakeaways: [challenge.conceptBriefing.title.trim()],
    },
    commonPitfalls: challenge.commonPitfalls.map((pitfall) => ({
      pitfall: pitfall.mistake.trim(),
      howToAvoid: pitfall.howToAvoid.trim(),
    })),
    steps: challenge.steps.map((step) => ({
      title: step.title.trim(),
      minutes: step.minutes,
      instructions: step.instruction.trim(),
      ...(step.starterPromptOrCode && step.starterPromptOrCode.trim()
        ? { starterPromptOrCode: step.starterPromptOrCode.trim() }
        : {}),
      checkpoint: step.checkpoint.trim(),
    })),
    deliverable: {
      artifact: challenge.deliverable.artifact.trim(),
      constraints: challenge.deliverable.constraints.map((c) => c.trim()),
    },
    hint: challenge.hint.trim(),
    workedExample: {
      title: challenge.workedExample.title.trim(),
      scenario: challenge.whyItMatters.trim(),
      annotatedExample: challenge.workedExample.codeOrSample.trim(),
      ...(challenge.workedExample.walkthrough.length > 0
        ? {
            explanation: challenge.workedExample.walkthrough
              .map((line) => line.trim())
              .join("\n"),
          }
        : {}),
    },
    selfCheckRubric: challenge.selfCheckRubric.map((item) => ({
      criterion: item.criterion.trim(),
      doneWell: item.goodSignal.trim(),
      doneShallow: item.shallowWarning.trim(),
    })),
    resources: challenge.resources.map((resource) => ({
      title: resource.title,
      url: resource.url,
      sourceType: resource.sourceType,
      verifiedByWebSearch: resource.verifiedByWebSearch,
      searchQuery: resource.searchQuery,
      focusSection: resource.focusSection,
      whyReadThis: resource.whyReadThis,
    })),
    isReferenceChallenge: challenge.isReferenceChallenge,
  };
}

/**
 * Converts verified Stage 1 + Stage 2b outputs into `RoadmapContent` for
 * `validateRoadmapContent` and `completeRoadmapProposal`.
 */
export function toPersistedRoadmapContent(
  architect: MilestoneArchitectOutput,
  challenges: readonly NormalizedChallengeDesign[],
): RoadmapContent {
  return {
    pedagogicalSummary: architect.pedagogicalSummary.trim(),
    milestones: architect.milestones.map(toPersistedMilestone),
    challenges: challenges.map(toPersistedChallenge),
  };
}
