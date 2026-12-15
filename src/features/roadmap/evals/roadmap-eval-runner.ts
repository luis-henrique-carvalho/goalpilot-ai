import { generateText, Output } from "ai";
import { z } from "zod";
import { getWeekStart } from "@/features/roadmap/roadmap.schemas";
import type {
  ChallengeDesignOutput,
  MilestoneArchitectItem,
  MilestoneArchitectOutput,
  RoadmapCriticDefect,
} from "@/features/roadmap/roadmap-ai.schemas";
import {
  executeRoadmapPipelineForContext,
  type RoadmapContext,
} from "@/features/roadmap/server/roadmap-job.server";
import {
  isSafePublicHttpsUrl,
  verifyAndNormalizeWeek,
  verifyMilestonesTopology,
} from "@/features/roadmap/server/roadmap-verifier.server";
import { resolveStageAiTarget } from "@/lib/ai/ai-models.server";
import { createLanguageModel } from "@/lib/ai/ai-sdk.server";
import {
  ROADMAP_EVAL_DATASET,
  computeScenarioRemainingDays,
  type RoadmapEvalScenario,
} from "./roadmap-eval-dataset";

export const JUDGE_PASS_THRESHOLD = 16;
const JUDGE_TIMEOUT_MS = 45_000;

export const roadmapJudgeOutputSchema = z.object({
  diagnosticAlignment: z.number(),
  briefingClarity: z.number(),
  stepExecutability: z.number(),
  deliverableConcreteness: z.number(),
  rationale: z.string(),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
});

export type RoadmapJudgeRawOutput = z.infer<typeof roadmapJudgeOutputSchema>;

export interface RoadmapJudgeScore extends RoadmapJudgeRawOutput {
  totalScore: number;
  passesThreshold: boolean;
}

export interface GeneratedRoadmapEvalCandidate {
  architect: MilestoneArchitectOutput;
  challenges: ChallengeDesignOutput[];
  verifiedUrls: string[];
}

export interface DeterministicGradeChecks {
  topologyOk: boolean;
  weekOk: boolean;
  depthOk: boolean;
  capacityOk: boolean;
  stepMinutesOk: boolean;
  referenceChallengeOk: boolean;
  masteredTopicsOk: boolean;
  urlsOk: boolean;
}

export interface DeterministicGradeResult {
  passed: boolean;
  defects: RoadmapCriticDefect[];
  checks: DeterministicGradeChecks;
}

export interface RoadmapEvalCaseResult {
  scenarioId: string;
  label: string;
  category: RoadmapEvalScenario["category"];
  locale: RoadmapEvalScenario["locale"];
  deterministic: DeterministicGradeResult;
  judge: RoadmapJudgeScore | null;
  challengeCount: number;
  milestoneCount: number;
  durationMs: number;
  error: string | null;
}

export interface RoadmapEvalReport {
  mode: "offline" | "live";
  judgeEnabled: boolean;
  totalCases: number;
  deterministicPassCount: number;
  judgePassCount: number | null;
  averageJudgeScore: number | null;
  meetsQualityBar: boolean;
  results: RoadmapEvalCaseResult[];
}

export interface RoadmapEvalDeps {
  runLivePipeline?: (
    scenario: RoadmapEvalScenario,
    remainingDays: { date: string; minutes: number }[],
  ) => Promise<GeneratedRoadmapEvalCandidate>;
  runJudge?: (params: {
    scenario: RoadmapEvalScenario;
    candidate: GeneratedRoadmapEvalCandidate;
  }) => Promise<RoadmapJudgeScore>;
}

export interface RunRoadmapEvalOptions {
  live?: boolean;
  judge?: boolean;
  scenarioIds?: readonly string[];
  deps?: RoadmapEvalDeps;
}

function addDaysIso(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function daysBetweenIso(startIso: string, endIso: string): number {
  const start = new Date(`${startIso}T00:00:00.000Z`).getTime();
  const end = new Date(`${endIso}T00:00:00.000Z`).getTime();
  return Math.max(1, Math.floor((end - start) / 86_400_000));
}

function computeBudgetHours(scenario: RoadmapEvalScenario): number {
  const weeklyMinutes =
    scenario.schedule.mondayMinutes +
    scenario.schedule.tuesdayMinutes +
    scenario.schedule.wednesdayMinutes +
    scenario.schedule.thursdayMinutes +
    scenario.schedule.fridayMinutes +
    scenario.schedule.saturdayMinutes +
    scenario.schedule.sundayMinutes;
  const weeks = Math.max(
    1,
    daysBetweenIso(scenario.today, scenario.goal.targetDate) / 7,
  );
  return Math.max(4, Math.floor((weeks * weeklyMinutes) / 60));
}

function buildFoundationMilestone(
  scenario: RoadmapEvalScenario,
  totalDays: number,
  estimatedHours: number,
): MilestoneArchitectItem {
  const isPt = scenario.locale === "pt-BR";
  const midDate = addDaysIso(
    scenario.today,
    Math.max(1, Math.floor(totalDays / 2)),
  );
  const targetDate =
    midDate <= scenario.goal.targetDate ? midDate : scenario.goal.targetDate;
  const stackHint =
    scenario.goal.diagnosticContext?.toolsOrStack[0] ??
    (isPt ? "ferramentas principais" : "core practice tools");
  const blockerHint =
    scenario.goal.diagnosticContext?.blockers[0] ??
    (isPt
      ? "execução sob restrição real"
      : "consistency under realistic constraints");

  return {
    tempId: "m1",
    title: isPt
      ? `Fundação aplicada: ${scenario.goal.outcome.slice(0, 48)}`
      : `Applied foundation: ${scenario.goal.outcome.slice(0, 48)}`,
    targetDate,
    durationWeeks: Math.max(2, Math.floor(totalDays / 14)),
    estimatedHours,
    whyThisPhaseNow: isPt
      ? `Estabelece base prática usando ${stackHint} sem repetir tópicos já dominados.`
      : `Builds direct practice habits with ${stackHint} without repeating mastered basics.`,
    description: isPt
      ? `Superar ${blockerHint} com entregáveis semanais mensuráveis.`
      : `Address ${blockerHint} through concrete weekly artifacts.`,
    competencyGoal: scenario.goal.firstChallenge,
    exitProof: isPt
      ? `Artefato inicial validado: ${scenario.goal.firstChallenge}`
      : `Verified initial artifact: ${scenario.goal.firstChallenge}`,
    exitCriteria: [
      scenario.goal.successCriterion,
      isPt
        ? "Zero dependências de tópicos introdutórios já dominados"
        : "Advances beyond already mastered prerequisite topics",
    ],
    prerequisiteTempIds: [],
    subSkills: [
      {
        topic: isPt
          ? "Execução guiada no fluxo alvo"
          : "Direct execution in target workflow",
        whatYouWillMaster: isPt
          ? `Produzir evidência verificável com ${stackHint}`
          : `Produce verifiable output using ${stackHint}`,
        commonMistake: isPt
          ? "Ficar apenas em leitura passiva sem gerar artefato"
          : "Passive reading without producing a verifiable artifact",
      },
    ],
  };
}

function buildConsolidationMilestone(
  scenario: RoadmapEvalScenario,
  totalDays: number,
  estimatedHours: number,
): MilestoneArchitectItem {
  const isPt = scenario.locale === "pt-BR";
  return {
    tempId: "m2",
    title: isPt
      ? "Consolidação e prova final"
      : "Consolidation and final proof",
    targetDate: scenario.goal.targetDate,
    durationWeeks: Math.max(2, Math.ceil(totalDays / 14)),
    estimatedHours,
    whyThisPhaseNow: isPt
      ? "Converte a base prática no critério final de sucesso até a data-alvo."
      : "Converts foundational fluency into the target success criterion by the deadline.",
    description: scenario.goal.successCriterion,
    competencyGoal: scenario.goal.successCriterion,
    exitProof: scenario.goal.successCriterion,
    exitCriteria: [scenario.goal.successCriterion],
    prerequisiteTempIds: ["m1"],
    subSkills: [
      {
        topic: isPt
          ? "Simulação em condições reais"
          : "Realistic performance transfer",
        whatYouWillMaster: scenario.goal.successCriterion,
        commonMistake: isPt
          ? "Praticar fora das restrições reais de tempo e qualidade"
          : "Practicing without realistic timing or evaluation constraints",
      },
    ],
  };
}

function buildFixtureMilestones(
  scenario: RoadmapEvalScenario,
): MilestoneArchitectOutput {
  const isPt = scenario.locale === "pt-BR";
  const totalDays = daysBetweenIso(scenario.today, scenario.goal.targetDate);
  const totalBudgetHours = computeBudgetHours(scenario);
  const m1Hours = Math.max(2, Math.floor(totalBudgetHours * 0.4));
  const m2Hours = Math.max(2, Math.floor(totalBudgetHours * 0.45));

  return {
    pedagogicalSummary: isPt
      ? `Plano em 2 marcos progressivos calibrado à agenda semanal para: ${scenario.goal.outcome}.`
      : `Two-milestone progression calibrated to the weekly schedule for: ${scenario.goal.outcome}.`,
    milestones: [
      buildFoundationMilestone(scenario, totalDays, m1Hours),
      buildConsolidationMilestone(scenario, totalDays, m2Hours),
    ],
  };
}

function buildFixtureSteps(
  scenario: RoadmapEvalScenario,
  durationMinutes: number,
  tool: string,
): ChallengeDesignOutput["steps"] {
  const isPt = scenario.locale === "pt-BR";
  const step1Minutes = Math.max(1, Math.floor(durationMinutes * 0.4));
  const step2Minutes = Math.max(1, durationMinutes - step1Minutes);

  return [
    {
      title: isPt ? "Preparação e recorte" : "Setup and scope",
      instruction: isPt
        ? `Configure ${tool} com o escopo exato da sessão.`
        : `Prepare ${tool} with the exact session constraint.`,
      minutes: step1Minutes,
      starterPromptOrCode: isPt
        ? `Objetivo: ${scenario.goal.firstChallenge}\nRestrição: ${durationMinutes} min`
        : `Target: ${scenario.goal.firstChallenge}\nConstraint: ${durationMinutes} min`,
      checkpoint: isPt
        ? "Escopo e critério de sucesso anotados."
        : "Scope and success checkpoint written down.",
    },
    {
      title: isPt ? "Execução principal e revisão" : "Core execution and audit",
      instruction: isPt
        ? "Execute a entrega completa sem consultar gabarito e valide na rubrica."
        : "Produce the full artifact unassisted and verify against the self-check rubric.",
      minutes: step2Minutes,
      starterPromptOrCode: isPt
        ? "Checklist: 1) Evidência salva 2) Gargalo anotado"
        : "Checklist: 1) Artifact saved 2) Bottleneck logged",
      checkpoint: isPt
        ? "Artefato salvo e autoavaliação concluída."
        : "Artifact saved and self-check completed.",
    },
  ];
}

function buildFixtureBriefingAndPitfalls(params: {
  isPt: boolean;
  durationMinutes: number;
  tool: string;
  blocker: string;
}) {
  const { isPt, durationMinutes, tool, blocker } = params;
  return {
    conceptBriefing: {
      title: isPt
        ? "Modelo mental de prática deliberada"
        : "Deliberate execution mental model",
      explanation: isPt
        ? `Concentre os ${durationMinutes} minutos em um único ciclo mensurável usando ${tool}, registrando onde trava antes de corrigir.`
        : `Focus all ${durationMinutes} minutes on one measurable cycle with ${tool}, isolating friction points before refining.`,
      mentalModelSummary: isPt
        ? "Preparar restrição -> Executar sem pausa -> Conferir contra critério."
        : "Set constraint -> Execute unassisted -> Audit against rubric.",
    },
    commonPitfalls: [
      {
        mistake: isPt
          ? `Repetir ${blocker} sem checkpoint`
          : `Repeating ${blocker} without a checkpoint`,
        howToAvoid: isPt
          ? "Parar no minuto de checagem e comparar com o critério objetivo."
          : "Pause at the step checkpoint and compare output against the objective signal.",
      },
    ],
  };
}

function buildFixtureDeepArtifacts(params: {
  scenario: RoadmapEvalScenario;
  durationMinutes: number;
  index: number;
  tool: string;
  blocker: string;
}) {
  const { scenario, durationMinutes, index, tool, blocker } = params;
  const isPt = scenario.locale === "pt-BR";
  const verifiedUrl = scenario.expectedVerifiedUrls[0] ?? null;

  return {
    ...buildFixtureBriefingAndPitfalls({
      isPt,
      durationMinutes,
      tool,
      blocker,
    }),
    deliverable: {
      artifact: isPt
        ? `Evidência prática da sessão ${index + 1} (${tool})`
        : `Session ${index + 1} verifiable practice artifact (${tool})`,
      constraints: [
        isPt
          ? `Concluído em <= ${durationMinutes} minutos`
          : `Completed within <= ${durationMinutes} minutes`,
        isPt
          ? "Sem pular o critério de verificação"
          : "Includes explicit self-check evidence",
      ],
    },
    workedExample: {
      title: isPt ? "Exemplo análogo comentado" : "Annotated worked sample",
      codeOrSample: isPt
        ? `Entrada mínima -> Aplicação com ${tool} -> Verificação objetiva`
        : `Minimal input -> Execution with ${tool} -> Objective verification`,
      walkthrough: [
        isPt
          ? "Define o critério antes de iniciar o cronômetro."
          : "Locks the success signal before starting the timer.",
        isPt
          ? "Compara o resultado final com o sinal de qualidade."
          : "Audits the finished artifact against the quality signal.",
      ],
    },
    selfCheckRubric: [
      {
        criterion: isPt ? "Completude e rigor" : "Completeness and rigor",
        goodSignal: isPt
          ? "Artefato completo atende todas as restrições sem atalhos."
          : "Finished artifact meets every constraint without skipping verification.",
        shallowWarning: isPt
          ? "Apenas anotações vagas sem prova executável."
          : "Vague notes produced instead of a concrete verifiable artifact.",
      },
    ],
    resources: [
      {
        title: isPt
          ? "Referência oficial verificada"
          : "Verified primary reference",
        url: verifiedUrl,
        sourceType: "url",
        focusSection: isPt
          ? "Guia prático principal"
          : "Core practical section",
        whyReadThis: isPt
          ? "Apoia diretamente a execução da sessão."
          : "Directly supports the session task.",
        searchQuery: `${scenario.goal.outcome} ${tool}`.trim(),
      },
    ],
  };
}

function buildFixtureChallengeForDay(params: {
  scenario: RoadmapEvalScenario;
  date: string;
  availableMinutes: number;
  index: number;
  milestoneTempId: string;
}): ChallengeDesignOutput {
  const { scenario, date, availableMinutes, index, milestoneTempId } = params;
  const isPt = scenario.locale === "pt-BR";
  const isRef = scenario.goal.baselineStatus === "pending" && index === 0;
  const durationMinutes = Math.min(availableMinutes, 45);
  const tool =
    scenario.goal.diagnosticContext?.toolsOrStack[0] ??
    (isPt ? "caderno de prática" : "practice log");
  const blocker =
    scenario.goal.diagnosticContext?.blockers[0] ??
    (isPt ? "perda de foco" : "execution drift");

  const title = isRef
    ? isPt
      ? `Diagnóstico inicial: ${scenario.goal.firstChallenge.slice(0, 70)}`
      : `Baseline check: ${scenario.goal.firstChallenge.slice(0, 70)}`
    : isPt
      ? `Sessão prática ${index + 1}: avanço aplicado (${date})`
      : `Practice session ${index + 1}: applied drill (${date})`;

  return {
    title,
    date,
    durationMinutes,
    milestoneTempId,
    isReferenceChallenge: isRef,
    instructions: isRef
      ? scenario.goal.firstChallenge
      : scenario.goal.successCriterion,
    completionCriterion: isPt
      ? `Entregável concluído em ${durationMinutes} min com rubrica verificada.`
      : `Artifact completed within ${durationMinutes} min and checked against rubric.`,
    whyItMatters: isPt
      ? `Ataca diretamente "${blocker}" usando ${tool} sem desperdiçar tempo com base já dominada.`
      : `Directly targets "${blocker}" using ${tool} while skipping already mastered basics.`,
    steps: buildFixtureSteps(scenario, durationMinutes, tool),
    hint: isPt
      ? "Se travar na metade, reduza o escopo para 1 caso real e finalize o ciclo."
      : "If stuck halfway, narrow to one concrete case and finish the feedback loop.",
    ...buildFixtureDeepArtifacts({
      scenario,
      durationMinutes,
      index,
      tool,
      blocker,
    }),
  };
}

/**
 * Deterministic offline candidate generator used by `pnpm eval:roadmap` when `--live` is not passed.
 */
export function generateOfflineRoadmapFixture(
  scenario: RoadmapEvalScenario,
): GeneratedRoadmapEvalCandidate {
  const architect = buildFixtureMilestones(scenario);
  const openDays = computeScenarioRemainingDays(scenario).filter(
    (day) => day.minutes > 0,
  );
  const selectedDays = openDays.slice(0, 4);
  const firstMilestoneId = architect.milestones[0]!.tempId;

  const challenges = selectedDays.map((day, index) =>
    buildFixtureChallengeForDay({
      scenario,
      date: day.date,
      availableMinutes: day.minutes,
      index,
      milestoneTempId: firstMilestoneId,
    }),
  );

  return {
    architect,
    challenges,
    verifiedUrls: [...scenario.expectedVerifiedUrls],
  };
}

function collectExtraChallengeDefects(params: {
  challenges: readonly ChallengeDesignOutput[];
  allowedUrls: ReadonlySet<string>;
  defects: RoadmapCriticDefect[];
}): { stepMinutesOk: boolean; urlsOk: boolean; extraDepthOk: boolean } {
  let stepMinutesOk = true;
  let urlsOk = true;
  let extraDepthOk = true;

  params.challenges.forEach((challenge, index) => {
    const rawStepSum = challenge.steps.reduce((sum, s) => sum + s.minutes, 0);
    if (
      challenge.steps.length === 0 ||
      rawStepSum !== challenge.durationMinutes
    ) {
      stepMinutesOk = false;
      params.defects.push({
        challengeIndex: index,
        field: "steps",
        issue: `Raw step minutes (${rawStepSum}m) do not equal durationMinutes (${challenge.durationMinutes}m)`,
        repairInstruction:
          "Ensure raw steps[].minutes sum exactly to durationMinutes.",
      });
    }

    const hasStarter = challenge.steps.some((s) =>
      Boolean(s.starterPromptOrCode && s.starterPromptOrCode.trim()),
    );
    const hasAllCheckpoints =
      challenge.steps.length > 0 &&
      challenge.steps.every((s) => Boolean(s.checkpoint.trim()));
    if (!hasStarter || !hasAllCheckpoints) {
      extraDepthOk = false;
      params.defects.push({
        challengeIndex: index,
        field: "pedagogicalDepth",
        issue:
          "Challenge steps must include non-empty checkpoints and starterPromptOrCode",
        repairInstruction:
          "Populate starterPromptOrCode on at least one step and non-empty checkpoint on all steps.",
      });
    }

    for (const resource of challenge.resources) {
      if (resource.url === null) continue;
      const trimmedUrl = resource.url.trim();
      if (
        !params.allowedUrls.has(trimmedUrl) ||
        !isSafePublicHttpsUrl(trimmedUrl)
      ) {
        urlsOk = false;
        params.defects.push({
          challengeIndex: index,
          field: "resources",
          issue: `Unverified or unsafe external URL "${resource.url}"`,
          repairInstruction:
            "Only cite verified curated URLs or set url to null with a searchQuery.",
        });
      }
    }
  });

  return { stepMinutesOk, urlsOk, extraDepthOk };
}

/**
 * Deterministic quality grader combining Stage 1 topology checks, Stage 3 symbolic verification,
 * raw step-minute equality, deep pedagogical step checks, and strict URL grounding checks.
 */
export function gradeRoadmapDeterministically(params: {
  scenario: RoadmapEvalScenario;
  architect: MilestoneArchitectOutput;
  challenges: readonly ChallengeDesignOutput[];
  verifiedUrls: readonly string[];
}): DeterministicGradeResult {
  const { scenario, architect, challenges, verifiedUrls } = params;
  const remainingDays = computeScenarioRemainingDays(scenario);

  const topology = verifyMilestonesTopology(architect, {
    today: scenario.today,
    targetDate: scenario.goal.targetDate,
    schedule: scenario.schedule,
  });

  const week = verifyAndNormalizeWeek({
    challenges,
    milestones: architect.milestones,
    remainingDays,
    targetDate: scenario.goal.targetDate,
    baselineStatus: scenario.goal.baselineStatus,
    masteredTopics: scenario.masteredTopics,
    verifiedUrls,
  });

  const extraDefects: RoadmapCriticDefect[] = [];
  const extraChecks = collectExtraChallengeDefects({
    challenges,
    allowedUrls: new Set(verifiedUrls),
    defects: extraDefects,
  });

  const allDefects = [...topology.defects, ...week.defects, ...extraDefects];
  const hasFieldDefect = (fields: readonly string[]): boolean =>
    week.defects.some((defect) => fields.includes(defect.field));

  return {
    passed: allDefects.length === 0,
    defects: allDefects,
    checks: {
      topologyOk: topology.ok,
      weekOk: week.ok,
      depthOk:
        extraChecks.extraDepthOk && !hasFieldDefect(["pedagogicalDepth"]),
      capacityOk: !hasFieldDefect(["date", "durationMinutes"]),
      stepMinutesOk: extraChecks.stepMinutesOk && !hasFieldDefect(["steps"]),
      referenceChallengeOk: !hasFieldDefect(["isReferenceChallenge"]),
      masteredTopicsOk: !hasFieldDefect(["title"]),
      urlsOk: extraChecks.urlsOk,
    },
  };
}

function toRoadmapContext(
  scenario: RoadmapEvalScenario,
  remainingDays: { date: string; minutes: number }[],
): RoadmapContext {
  return {
    goal: { ...scenario.goal },
    schedule: { ...scenario.schedule },
    proposal: {
      id: `eval-proposal-${scenario.id}`,
      locale: scenario.locale,
      weekStart: getWeekStart(scenario.today),
    },
    remainingDays,
    masteredTopics: [...scenario.masteredTopics],
  };
}

async function defaultRunLivePipeline(
  scenario: RoadmapEvalScenario,
  remainingDays: { date: string; minutes: number }[],
): Promise<GeneratedRoadmapEvalCandidate> {
  const result = await executeRoadmapPipelineForContext({
    context: toRoadmapContext(scenario, remainingDays),
    today: scenario.today,
  });
  return {
    architect: result.architect,
    challenges: result.challenges,
    verifiedUrls: result.verifiedUrls,
  };
}

function clampJudgeDimension(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(5, Math.max(0, Math.round(value * 10) / 10));
}

export function normalizeJudgeScore(
  raw: RoadmapJudgeRawOutput,
): RoadmapJudgeScore {
  const diagnosticAlignment = clampJudgeDimension(raw.diagnosticAlignment);
  const briefingClarity = clampJudgeDimension(raw.briefingClarity);
  const stepExecutability = clampJudgeDimension(raw.stepExecutability);
  const deliverableConcreteness = clampJudgeDimension(
    raw.deliverableConcreteness,
  );
  const totalScore =
    Math.round(
      (diagnosticAlignment +
        briefingClarity +
        stepExecutability +
        deliverableConcreteness) *
        10,
    ) / 10;

  return {
    ...raw,
    diagnosticAlignment,
    briefingClarity,
    stepExecutability,
    deliverableConcreteness,
    totalScore,
    passesThreshold: totalScore >= JUDGE_PASS_THRESHOLD,
  };
}

async function defaultRunJudge(params: {
  scenario: RoadmapEvalScenario;
  candidate: GeneratedRoadmapEvalCandidate;
}): Promise<RoadmapJudgeScore> {
  const target = resolveStageAiTarget("roadmap_critic");
  const model = createLanguageModel(
    target.provider,
    target.model,
    target.apiKey,
  );

  const response = await generateText({
    model,
    abortSignal: AbortSignal.timeout(JUDGE_TIMEOUT_MS),
    output: Output.object({ schema: roadmapJudgeOutputSchema }),
    system: [
      "You are an independent pedagogical quality evaluator for GoalPilot AI.",
      "Score each of the 4 rubric dimensions from 0 to 5 (5 = exceptional, 0 = unusable):",
      "1. diagnosticAlignment: Fits learner level, blockers, tools/stack, constraints, masteredTopics, and baselineStatus.",
      "2. briefingClarity: conceptBriefing mental model and commonPitfalls teach clearly without fluff.",
      "3. stepExecutability: Timed steps, starterPromptOrCode, and checkpoints are immediately actionable.",
      "4. deliverableConcreteness: Deliverable artifact, constraints, workedExample, and selfCheckRubric make quality unambiguous.",
    ].join("\n"),
    prompt: JSON.stringify({
      scenario: params.scenario,
      architect: params.candidate.architect,
      challenges: params.candidate.challenges,
    }),
  });

  return normalizeJudgeScore(roadmapJudgeOutputSchema.parse(response.output));
}

async function evaluateSingleScenario(params: {
  scenario: RoadmapEvalScenario;
  live: boolean;
  judge: boolean;
  runLive: NonNullable<RoadmapEvalDeps["runLivePipeline"]>;
  runJudge: NonNullable<RoadmapEvalDeps["runJudge"]>;
}): Promise<RoadmapEvalCaseResult> {
  const { scenario, live, judge, runLive, runJudge } = params;
  const startedAt = Date.now();
  const remainingDays = computeScenarioRemainingDays(scenario);

  try {
    const candidate = live
      ? await runLive(scenario, remainingDays)
      : generateOfflineRoadmapFixture(scenario);

    const deterministic = gradeRoadmapDeterministically({
      scenario,
      architect: candidate.architect,
      challenges: candidate.challenges,
      verifiedUrls: candidate.verifiedUrls,
    });

    const judgeScore = judge ? await runJudge({ scenario, candidate }) : null;

    return {
      scenarioId: scenario.id,
      label: scenario.label,
      category: scenario.category,
      locale: scenario.locale,
      deterministic,
      judge: judgeScore,
      challengeCount: candidate.challenges.length,
      milestoneCount: candidate.architect.milestones.length,
      durationMs: Date.now() - startedAt,
      error: null,
    };
  } catch (error) {
    return {
      scenarioId: scenario.id,
      label: scenario.label,
      category: scenario.category,
      locale: scenario.locale,
      deterministic: {
        passed: false,
        defects: [
          {
            challengeIndex: null,
            field: "execution",
            issue: error instanceof Error ? error.message : "Unknown error",
            repairInstruction: "Resolve pipeline execution error.",
          },
        ],
        checks: {
          topologyOk: false,
          weekOk: false,
          depthOk: false,
          capacityOk: false,
          stepMinutesOk: false,
          referenceChallengeOk: false,
          masteredTopicsOk: false,
          urlsOk: false,
        },
      },
      judge: null,
      challengeCount: 0,
      milestoneCount: 0,
      durationMs: Date.now() - startedAt,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Executes the 20-case Roadmap quality eval suite in offline deterministic mode (default)
 * or `--live` / `--judge` modes.
 */
export async function runRoadmapEval(
  options: RunRoadmapEvalOptions = {},
): Promise<RoadmapEvalReport> {
  const live = options.live ?? false;
  const judge = options.judge ?? false;
  const runLive = options.deps?.runLivePipeline ?? defaultRunLivePipeline;
  const runJudge = options.deps?.runJudge ?? defaultRunJudge;

  const selectedIds = options.scenarioIds ? new Set(options.scenarioIds) : null;
  const scenarios = selectedIds
    ? ROADMAP_EVAL_DATASET.filter((item) => selectedIds.has(item.id))
    : ROADMAP_EVAL_DATASET;

  const results: RoadmapEvalCaseResult[] = [];
  for (const scenario of scenarios) {
    results.push(
      await evaluateSingleScenario({
        scenario,
        live,
        judge,
        runLive,
        runJudge,
      }),
    );
  }

  const totalCases = results.length;
  const deterministicPassCount = results.filter(
    (item) => item.deterministic.passed,
  ).length;
  const judgedResults = results.filter((item) => item.judge !== null);
  const judgePassCount = judge
    ? judgedResults.filter((item) => item.judge!.passesThreshold).length
    : null;
  const averageJudgeScore =
    judge && judgedResults.length > 0
      ? Math.round(
          (judgedResults.reduce(
            (sum, item) => sum + item.judge!.totalScore,
            0,
          ) /
            judgedResults.length) *
            10,
        ) / 10
      : null;

  const requiredPrdPasses = Math.ceil(totalCases * 0.8);
  const meetsQualityBar =
    totalCases > 0 &&
    deterministicPassCount === totalCases &&
    (!judge ||
      (averageJudgeScore !== null &&
        averageJudgeScore >= JUDGE_PASS_THRESHOLD &&
        judgePassCount !== null &&
        judgePassCount >= requiredPrdPasses));

  return {
    mode: live ? "live" : "offline",
    judgeEnabled: judge,
    totalCases,
    deterministicPassCount,
    judgePassCount,
    averageJudgeScore,
    meetsQualityBar,
    results,
  };
}

/**
 * Formats an aligned terminal scorecard for the Roadmap eval run.
 */
export function formatRoadmapEvalScorecard(report: RoadmapEvalReport): string {
  const lines: string[] = [
    `GoalPilot Roadmap Eval Scorecard (${report.mode}${report.judgeEnabled ? " + judge" : ""})`,
    "=".repeat(72),
    `Deterministic: ${report.deterministicPassCount}/${report.totalCases} deterministic pass`,
  ];

  if (report.judgeEnabled && report.averageJudgeScore !== null) {
    lines.push(
      `LLM-as-Judge:  avg judge score ${report.averageJudgeScore.toFixed(1)}/20 (${report.judgePassCount}/${report.totalCases} >= ${JUDGE_PASS_THRESHOLD}/20)`,
    );
  }

  lines.push(`Quality Bar:   ${report.meetsQualityBar ? "PASS" : "FAIL"}`);
  lines.push("-".repeat(72));

  for (const item of report.results) {
    const detStatus = item.deterministic.passed ? "PASS" : "FAIL";
    const judgePart =
      item.judge !== null
        ? ` | judge ${item.judge.totalScore.toFixed(1)}/20`
        : "";
    lines.push(
      `[${detStatus}] ${item.scenarioId.padEnd(22)} (${item.locale.padEnd(5)}, ${item.milestoneCount}M/${item.challengeCount}C)${judgePart}`,
    );
    if (!item.deterministic.passed) {
      for (const defect of item.deterministic.defects) {
        lines.push(`       -> [${defect.field}] ${defect.issue}`);
      }
    }
  }

  lines.push("=".repeat(72));
  return lines.join("\n");
}
