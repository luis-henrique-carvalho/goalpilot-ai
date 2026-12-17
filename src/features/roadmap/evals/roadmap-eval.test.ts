import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { assertStrictAiOutputSchema } from "@/test-utils/ai-schema-assertions";
import {
  ROADMAP_EVAL_DATASET,
  computeScenarioRemainingDays,
} from "./roadmap-eval-dataset";
import {
  formatRoadmapEvalScorecard,
  generateOfflineRoadmapFixture,
  gradeRoadmapDeterministically,
  roadmapJudgeOutputSchema,
  runRoadmapEval,
} from "./roadmap-eval-runner";

describe("roadmap eval dataset", () => {
  it("contains exactly 20 distinct realistic scenarios covering all required edge cases", () => {
    expect(ROADMAP_EVAL_DATASET).toHaveLength(20);

    const ids = new Set(ROADMAP_EVAL_DATASET.map((scenario) => scenario.id));
    expect(ids.size).toBe(20);

    const categories = new Set(
      ROADMAP_EVAL_DATASET.map((scenario) => scenario.category),
    );
    expect(categories).toEqual(
      new Set([
        "programming-ai",
        "languages",
        "academic-exams",
        "creative-skills",
      ]),
    );

    const locales = new Set(
      ROADMAP_EVAL_DATASET.map((scenario) => scenario.locale),
    );
    expect(locales).toEqual(new Set(["en", "pt-BR"]));

    expect(
      ROADMAP_EVAL_DATASET.some(
        (scenario) => scenario.goal.baselineStatus === "pending",
      ),
    ).toBe(true);
    expect(
      ROADMAP_EVAL_DATASET.some(
        (scenario) => scenario.goal.baselineStatus === "recorded",
      ),
    ).toBe(true);
    expect(
      ROADMAP_EVAL_DATASET.some(
        (scenario) => scenario.masteredTopics.length > 0,
      ),
    ).toBe(true);
    expect(
      ROADMAP_EVAL_DATASET.some(
        (scenario) => scenario.otherGoalChallenges.length > 0,
      ),
    ).toBe(true);
    expect(
      ROADMAP_EVAL_DATASET.some(
        (scenario) =>
          scenario.schedule.mondayMinutes === 0 &&
          scenario.schedule.tuesdayMinutes === 0 &&
          scenario.schedule.wednesdayMinutes === 0 &&
          scenario.schedule.thursdayMinutes === 0 &&
          scenario.schedule.fridayMinutes === 0 &&
          scenario.schedule.saturdayMinutes > 0 &&
          scenario.schedule.sundayMinutes > 0,
      ),
    ).toBe(true);
    expect(
      ROADMAP_EVAL_DATASET.some(
        (scenario) => computeScenarioRemainingDays(scenario).length <= 4,
      ),
    ).toBe(true);
    expect(
      ROADMAP_EVAL_DATASET.some((scenario) =>
        computeScenarioRemainingDays(scenario).some(
          (day) => day.minutes > 0 && day.minutes <= 30,
        ),
      ),
    ).toBe(true);

    for (const scenario of ROADMAP_EVAL_DATASET) {
      const openDays = computeScenarioRemainingDays(scenario).filter(
        (day) => day.minutes > 0,
      );
      expect(
        openDays.length,
        `Scenario ${scenario.id} must have open study days`,
      ).toBeGreaterThan(0);
    }
  });
});

describe("deterministic roadmap grader", () => {
  it("passes valid deep roadmaps across all 20 offline fixtures", () => {
    for (const scenario of ROADMAP_EVAL_DATASET) {
      const candidate = generateOfflineRoadmapFixture(scenario);
      const grade = gradeRoadmapDeterministically({
        scenario,
        architect: candidate.architect,
        challenges: candidate.challenges,
        verifiedUrls: candidate.verifiedUrls,
      });

      expect(
        grade.passed,
        `Expected ${scenario.id} to pass: ${JSON.stringify(grade.defects)}`,
      ).toBe(true);
      expect(grade.defects).toHaveLength(0);
    }
  });

  it("catches shallow pedagogical fields, missing starterPromptOrCode, and empty step checkpoints", () => {
    const scenario = ROADMAP_EVAL_DATASET[0]!;
    const candidate = generateOfflineRoadmapFixture(scenario);
    const brokenChallenge = {
      ...candidate.challenges[0]!,
      conceptBriefing: {
        title: "   ",
        explanation: "",
        mentalModelSummary: "",
      },
      commonPitfalls: [],
      steps: candidate.challenges[0]!.steps.map((step) => ({
        ...step,
        starterPromptOrCode: null,
        checkpoint: "   ",
      })),
      deliverable: { artifact: "", constraints: [] },
      workedExample: { title: "", codeOrSample: "", walkthrough: [] },
      selfCheckRubric: [],
    };

    const grade = gradeRoadmapDeterministically({
      scenario,
      architect: candidate.architect,
      challenges: [brokenChallenge, ...candidate.challenges.slice(1)],
      verifiedUrls: candidate.verifiedUrls,
    });

    expect(grade.passed).toBe(false);
    expect(grade.checks.depthOk).toBe(false);
  });

  it("catches step-minutes sum mismatch against durationMinutes", () => {
    const scenario = ROADMAP_EVAL_DATASET[0]!;
    const candidate = generateOfflineRoadmapFixture(scenario);
    const brokenChallenge = {
      ...candidate.challenges[0]!,
      durationMinutes: 30,
      steps: [
        { ...candidate.challenges[0]!.steps[0]!, minutes: 10 },
        { ...candidate.challenges[0]!.steps[1]!, minutes: 10 },
      ],
    };

    const grade = gradeRoadmapDeterministically({
      scenario,
      architect: candidate.architect,
      challenges: [brokenChallenge, ...candidate.challenges.slice(1)],
      verifiedUrls: candidate.verifiedUrls,
    });

    expect(grade.passed).toBe(false);
    expect(grade.checks.stepMinutesOk).toBe(false);
  });

  it("catches shared daily capacity overflow caused by competing active goal challenges", () => {
    const scenario = ROADMAP_EVAL_DATASET.find(
      (item) => item.otherGoalChallenges.length > 0,
    )!;
    const candidate = generateOfflineRoadmapFixture(scenario);
    const competingDay = scenario.otherGoalChallenges[0]!;
    const overbookedChallenge = {
      ...candidate.challenges[0]!,
      date: competingDay.date,
      durationMinutes: 60,
      steps: candidate.challenges[0]!.steps.map((step, index) => ({
        ...step,
        minutes: index === 0 ? 30 : 30,
      })),
    };

    const grade = gradeRoadmapDeterministically({
      scenario,
      architect: candidate.architect,
      challenges: [overbookedChallenge],
      verifiedUrls: candidate.verifiedUrls,
    });

    expect(grade.passed).toBe(false);
    expect(grade.checks.capacityOk).toBe(false);
  });

  it("catches missing Reference Challenge when baselineStatus is pending", () => {
    const scenario = ROADMAP_EVAL_DATASET.find(
      (item) => item.goal.baselineStatus === "pending",
    )!;
    const candidate = generateOfflineRoadmapFixture(scenario);
    const nonRefChallenges = candidate.challenges.map((challenge) => ({
      ...challenge,
      isReferenceChallenge: false,
    }));

    const grade = gradeRoadmapDeterministically({
      scenario,
      architect: candidate.architect,
      challenges: nonRefChallenges,
      verifiedUrls: candidate.verifiedUrls,
    });

    expect(grade.passed).toBe(false);
    expect(grade.checks.referenceChallengeOk).toBe(false);
  });

  it("catches repetition of masteredTopics", () => {
    const scenario = ROADMAP_EVAL_DATASET.find(
      (item) => item.masteredTopics.length > 0,
    )!;
    const candidate = generateOfflineRoadmapFixture(scenario);
    const repeatedTopic = scenario.masteredTopics[0]!;
    const repeatedChallenge = {
      ...candidate.challenges[0]!,
      isReferenceChallenge: false,
      title: `Basics of ${repeatedTopic}`,
    };

    const grade = gradeRoadmapDeterministically({
      scenario,
      architect: candidate.architect,
      challenges: [repeatedChallenge, ...candidate.challenges.slice(1)],
      verifiedUrls: candidate.verifiedUrls,
    });

    expect(grade.passed).toBe(false);
    expect(grade.checks.masteredTopicsOk).toBe(false);
  });

  it("catches unverified or fabricated external URLs", () => {
    const scenario = ROADMAP_EVAL_DATASET[0]!;
    const candidate = generateOfflineRoadmapFixture(scenario);
    const fabricatedUrlChallenge = {
      ...candidate.challenges[0]!,
      resources: [
        {
          ...candidate.challenges[0]!.resources[0]!,
          url: "https://fabricated.example.com/invented-guide",
        },
      ],
    };

    const grade = gradeRoadmapDeterministically({
      scenario,
      architect: candidate.architect,
      challenges: [fabricatedUrlChallenge, ...candidate.challenges.slice(1)],
      verifiedUrls: candidate.verifiedUrls,
    });

    expect(grade.passed).toBe(false);
    expect(grade.checks.urlsOk).toBe(false);
  });

  it("catches milestone topology cycles and budget violations", () => {
    const scenario = ROADMAP_EVAL_DATASET[0]!;
    const candidate = generateOfflineRoadmapFixture(scenario);
    const cyclicArchitect = {
      ...candidate.architect,
      milestones: candidate.architect.milestones.map((milestone, index) =>
        index === 0
          ? { ...milestone, prerequisiteTempIds: ["m2"], estimatedHours: 9999 }
          : milestone,
      ),
    };

    const grade = gradeRoadmapDeterministically({
      scenario,
      architect: cyclicArchitect,
      challenges: candidate.challenges,
      verifiedUrls: candidate.verifiedUrls,
    });

    expect(grade.passed).toBe(false);
    expect(grade.checks.topologyOk).toBe(false);
    const scorecard = formatRoadmapEvalScorecard({
      mode: "offline",
      judgeEnabled: false,
      totalCases: 1,
      deterministicPassCount: 0,
      judgePassCount: null,
      averageJudgeScore: null,
      meetsQualityBar: false,
      results: [
        {
          scenarioId: scenario.id,
          label: scenario.label,
          category: scenario.category,
          locale: scenario.locale,
          deterministic: grade,
          judge: null,
          challengeCount: candidate.challenges.length,
          milestoneCount: cyclicArchitect.milestones.length,
          durationMs: 1,
          error: null,
        },
      ],
    });
    expect(scorecard).toContain("[FAIL] ai-evals-en");
    expect(scorecard).toContain("prerequisiteTempIds");
  });
});

describe("roadmap eval runner and LLM-as-Judge schema", () => {
  it("verifies roadmapJudgeOutputSchema is strict JSON-Schema compliant for Output.object", async () => {
    await assertStrictAiOutputSchema(
      roadmapJudgeOutputSchema,
      "roadmapJudgeOutputSchema",
    );
  });

  it("delegates to runLivePipeline when live mode is enabled", async () => {
    const scenario = ROADMAP_EVAL_DATASET[0]!;
    const runLivePipeline = vi.fn(async (targetScenario) =>
      generateOfflineRoadmapFixture(targetScenario),
    );

    const report = await runRoadmapEval({
      live: true,
      scenarioIds: [scenario.id],
      deps: { runLivePipeline },
    });

    expect(runLivePipeline).toHaveBeenCalledTimes(1);
    expect(report.mode).toBe("live");
    expect(report.totalCases).toBe(1);
    expect(report.deterministicPassCount).toBe(1);
    expect(report.meetsQualityBar).toBe(true);
  });

  it("runs all 20 cases in offline mode with 20/20 deterministic pass and formats scorecard", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const report = await runRoadmapEval();

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(report.mode).toBe("offline");
    expect(report.judgeEnabled).toBe(false);
    expect(report.totalCases).toBe(20);
    expect(report.deterministicPassCount).toBe(20);
    expect(report.averageJudgeScore).toBeNull();
    expect(report.meetsQualityBar).toBe(true);

    const scorecard = formatRoadmapEvalScorecard(report);
    expect(scorecard).toContain("20/20 deterministic pass");
    expect(scorecard).toContain("ai-evals-en");
    expect(scorecard).toContain("podcast-editing-pt");
    fetchSpy.mockRestore();
  });

  it("aggregates mocked --judge rubric scores against the 16/20 PRD threshold", async () => {
    const passingJudge = vi.fn(async () => ({
      diagnosticAlignment: 5,
      briefingClarity: 4,
      stepExecutability: 5,
      deliverableConcreteness: 4,
      totalScore: 18,
      passesThreshold: true,
      rationale: "Well calibrated to diagnostic brief and constraints.",
      strengths: ["Concrete steps and checkpoints"],
      weaknesses: [],
    }));

    const passingReport = await runRoadmapEval({
      judge: true,
      deps: { runJudge: passingJudge },
    });

    expect(passingJudge).toHaveBeenCalledTimes(20);
    expect(passingReport.judgeEnabled).toBe(true);
    expect(passingReport.averageJudgeScore).toBe(18);
    expect(passingReport.judgePassCount).toBe(20);
    expect(passingReport.meetsQualityBar).toBe(true);
    expect(formatRoadmapEvalScorecard(passingReport)).toContain("18.0/20");

    const failingJudge = vi.fn(async () => ({
      diagnosticAlignment: 3,
      briefingClarity: 3,
      stepExecutability: 3,
      deliverableConcreteness: 3,
      totalScore: 12,
      passesThreshold: false,
      rationale: "Steps are too generic and ignore user blockers.",
      strengths: [],
      weaknesses: ["Weak diagnostic alignment"],
    }));

    const failingReport = await runRoadmapEval({
      judge: true,
      deps: { runJudge: failingJudge },
    });

    expect(failingReport.averageJudgeScore).toBe(12);
    expect(failingReport.judgePassCount).toBe(0);
    expect(failingReport.meetsQualityBar).toBe(false);
  });
});
