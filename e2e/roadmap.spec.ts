import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { createEmailVerificationToken } from "better-auth/api";
import { eq } from "drizzle-orm";
import {
  learningGoal,
  learningRoadmapChallenge,
  learningRoadmapMilestone,
  learningRoadmapProposal,
  studySchedule,
  subscription,
  user,
} from "../src/db/schema";
import {
  assertDarkModeToggle,
  assertResponsiveViewports,
  createE2eDb,
} from "./helpers/e2e-harness";

type Locale = "en" | "pt-BR";

const COPY = {
  en: {
    name: "Full name",
    email: "Email",
    password: "Password",
    confirm: "Confirm password",
    signup: "Create account",
    pending: "Preparing your roadmap",
    previewBadge: "Preview to confirm",
    coachInput: "Ask the Coach for a preview adjustment before confirming",
    coachAdjust: "Adjust preview",
    adjustedBadge: "Adjusted",
    confirmAndStart: "Confirm and start roadmap",
    ribbonLabel: "Milestone ribbon",
    finalProofLabel: "Final proof",
    detailsButton: "Details",
    startNow: "Start now",
    startSession: "Start",
    onDemand: "On demand",
    completeAndAdvance: "Complete session and advance",
    sessionNoteLabel: "Short note on your attempt (optional)",
    pendingSessions: "Pending (1)",
    resumeSession: "Resume",
    readyForProof: "Journey ready for proof",
    recordFinalProof: "Record final proof",
    finalProofDialogTitle: "Record final goal proof",
    scoreLabel: "Score (0–100)",
    confirmFinalProof: "Confirm final proof",
    finalProofRecorded: "Final proof recorded",
    upgradeBannerTitle: "Pro Subscription required to create or edit goals",
    manageSubscription: "Manage subscription",
    sessionsCount: (done: number, total: number) => `${done}/${total} sessions`,
    dashboardProgress: (done: number, total: number) =>
      `${done} of ${total} sessions`,
    startTodaySession: "Start today’s session",
  },
  "pt-BR": {
    name: "Nome completo",
    email: "E-mail",
    password: "Senha",
    confirm: "Confirmar senha",
    signup: "Criar conta",
    pending: "Preparando seu roteiro",
    previewBadge: "Prévia para confirmar",
    coachInput: "Pedir ajuste ao Coach antes de confirmar",
    coachAdjust: "Ajustar prévia",
    adjustedBadge: "Ajustado",
    confirmAndStart: "Confirmar e iniciar roteiro",
    ribbonLabel: "Fita de marcos",
    finalProofLabel: "Prova final",
    detailsButton: "Detalhes",
    startNow: "Iniciar agora",
    startSession: "Iniciar",
    onDemand: "Sob demanda",
    completeAndAdvance: "Concluir sessão e avançar",
    sessionNoteLabel: "Nota curta sobre sua tentativa (opcional)",
    pendingSessions: "Pendências (1)",
    resumeSession: "Retomar",
    readyForProof: "Jornada pronta para prova",
    recordFinalProof: "Registrar prova final",
    finalProofDialogTitle: "Registrar prova final da meta",
    scoreLabel: "Pontuação (0–100)",
    confirmFinalProof: "Confirmar prova final",
    finalProofRecorded: "Prova final registrada",
    upgradeBannerTitle: "Assinatura Pro necessária para criar ou editar metas",
    manageSubscription: "Gerenciar assinatura",
    sessionsCount: (done: number, total: number) => `${done}/${total} sessões`,
    dashboardProgress: (done: number, total: number) =>
      `${done} de ${total} sessões`,
    startTodaySession: "Iniciar sessão de hoje",
  },
} as const;

function authSecret(): string {
  if (process.env.BETTER_AUTH_SECRET) return process.env.BETTER_AUTH_SECRET;
  const envPath = path.resolve(process.cwd(), ".env");
  const match = fs
    .readFileSync(envPath, "utf8")
    .match(/^BETTER_AUTH_SECRET=(.*)$/m);
  if (!match) throw new Error("BETTER_AUTH_SECRET is required for e2e");
  return match[1].trim().replace(/^["']|["']$/g, "");
}

async function signUp(
  page: Page,
  locale: Locale,
): Promise<{ id: string; email: string }> {
  const labels = COPY[locale];
  const email = `e2e-roadmap-${randomUUID()}@example.com`;
  await page.goto(`/${locale}/sign-up`);
  await page.getByLabel(labels.name).fill("Roadmap Learner");
  await page.getByLabel(labels.email, { exact: true }).fill(email);
  await page
    .getByLabel(labels.password, { exact: true })
    .fill("GoalPilotPassword123!");
  await page
    .getByLabel(labels.confirm, { exact: true })
    .fill("GoalPilotPassword123!");
  await page.getByRole("button", { name: labels.signup }).click();
  await expect(page).toHaveURL(new RegExp(`/${locale}/verify-email`));
  const token = await createEmailVerificationToken(authSecret(), email);
  await page.goto(
    `/api/auth/verify-email?token=${encodeURIComponent(token)}&callbackURL=${encodeURIComponent(`/${locale}/dashboard`)}`,
  );
  await expect(page).toHaveURL(new RegExp(`/${locale}/dashboard$`));
  const ctx = createE2eDb();
  try {
    const [row] = await ctx.db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, email));
    if (!row) throw new Error("Signed-up user was not persisted");
    return { id: row.id, email };
  } finally {
    await ctx.cleanup();
  }
}

function datePlusDays(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function weekStart(today: string): string {
  const date = new Date(`${today}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}

interface SeededIds {
  goalId: string;
  proposalId: string;
  m1Id: string;
  m2Id: string;
  c1Id: string;
  c2Id: string;
  c3Id: string;
  today: string;
  deadline: string;
}

async function seedPendingGoalJourney(
  userId: string,
  locale: Locale,
): Promise<SeededIds> {
  const ctx = createE2eDb();
  const goalId = randomUUID();
  const proposalId = randomUUID();
  const m1Id = randomUUID();
  const m2Id = randomUUID();
  const c1Id = randomUUID();
  const c2Id = randomUUID();
  const c3Id = randomUUID();
  const today = datePlusDays(0);
  const deadline = datePlusDays(60);
  const start = weekStart(today);

  try {
    await ctx.db.insert(subscription).values({
      id: randomUUID(),
      userId,
      stripeCustomerId: `cus_${randomUUID()}`,
      stripeSubscriptionId: `sub_${randomUUID()}`,
      planKey: "pro",
      status: "active",
      currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000),
    });
    await ctx.db.insert(studySchedule).values({
      id: randomUUID(),
      userId,
      timezone: "UTC",
      mondayMinutes: 60,
      tuesdayMinutes: 60,
      wednesdayMinutes: 60,
      thursdayMinutes: 60,
      fridayMinutes: 60,
      saturdayMinutes: 60,
      sundayMinutes: 60,
    });
    await ctx.db.insert(learningGoal).values({
      id: goalId,
      userId,
      outcome: "Photography portfolio",
      targetDate: deadline,
      successCriterion: "Ten portraits reviewed against lighting rubric",
      baselineStatus: "recorded",
      baselineValue: "2 casual snapshots",
      firstChallenge: "Take a portrait",
    });
    await ctx.db.insert(learningRoadmapProposal).values({
      id: proposalId,
      userId,
      goalId,
      locale,
      weekStart: start,
      timezone: "UTC",
      status: "pending",
      progressDayIndex: 0,
      finalProofTaken: false,
      finalProofScore: null,
    });
    return {
      goalId,
      proposalId,
      m1Id,
      m2Id,
      c1Id,
      c2Id,
      c3Id,
      today,
      deadline,
    };
  } finally {
    await ctx.cleanup();
  }
}

async function completePendingProposalWithV3Skeleton(ids: SeededIds) {
  const ctx = createE2eDb();
  try {
    await ctx.db.transaction(async (tx) => {
      await tx
        .update(learningRoadmapProposal)
        .set({
          status: "completed",
          pedagogicalSummary: "Master natural light before portrait studio.",
        })
        .where(eq(learningRoadmapProposal.id, ids.proposalId));

      await tx.insert(learningRoadmapMilestone).values([
        {
          id: ids.m1Id,
          proposalId: ids.proposalId,
          orderIndex: 0,
          title: "Window Light Foundations",
          description: "Control soft directional window light.",
          targetDate: datePlusDays(20),
          competencyGoal: "Shoot consistent key-to-fill ratios indoors.",
          exitProof: "Deliver 3 portraits with clean catchlights.",
          topicsJson: JSON.stringify(["Key light angle", "Catchlights"]),
          prerequisiteMilestoneIdsJson: JSON.stringify([]),
        },
        {
          id: ids.m2Id,
          proposalId: ids.proposalId,
          orderIndex: 1,
          title: "Outdoor Shade Portraits",
          description: "Direct subjects in open shade.",
          targetDate: datePlusDays(45),
          competencyGoal:
            "Balance background brightness with subject exposure.",
          exitProof: "Deliver 2 environmental portraits.",
          topicsJson: JSON.stringify(["Open shade", "Subject posing"]),
          prerequisiteMilestoneIdsJson: JSON.stringify([ids.m1Id]),
        },
      ]);

      await tx.insert(learningRoadmapChallenge).values([
        {
          id: ids.c1Id,
          proposalId: ids.proposalId,
          milestoneId: ids.m1Id,
          orderIndex: 0,
          weekNumber: 1,
          dayNumber: 1,
          scheduledDateLabel: "Week 1 · Day 1",
          modality: "practice",
          focusSummary: "Shoot 5 angles near a north-facing window.",
          jitGenerated: true,
          completed: false,
          title: "45-degree window key drill",
          date: ids.today,
          durationMinutes: 45,
          instructions: "Shoot 5 angles near a north-facing window.",
          completionCriterion: "Pick the clearest catchlight angle.",
          whyItMatters: "Window angle defines portrait depth.",
          conceptBriefingJson: JSON.stringify({
            summary: "Position your subject at 45 degrees from window light.",
            mentalModel: "Light angle -> Shadow falloff -> Catchlight",
          }),
          commonPitfallsJson: JSON.stringify([
            {
              pitfall: "Flat frontal light",
              howToAvoid: "Rotate subject 30–45 degrees away from glass.",
            },
          ]),
          stepsJson: JSON.stringify([
            {
              title: "Set up subject near window",
              minutes: 20,
              instructions: "Measure falloff across cheek.",
              checkpoint: "Clear triangle shadow visible.",
            },
            {
              title: "Review catchlights",
              minutes: 25,
              instructions: "Select best frame.",
              checkpoint: "Sharp eye catchlight confirmed.",
            },
          ]),
          deliverableJson: JSON.stringify({
            artifact: "1 calibrated window portrait",
            constraints: ["No flash", "Single light source"],
          }),
          hint: "Move one step closer to soften shadow transitions.",
          workedExampleJson: JSON.stringify({
            title: "Rembrandt angle sample",
            scenario: "Subject seated 1m from north window.",
            annotatedExample: "45-degree angle yields crisp catchlight.",
          }),
          selfCheckRubricJson: JSON.stringify([
            {
              criterion: "Defined catchlight",
              doneWell: "Bright catchlight in upper eye",
              doneShallow: "Flat dull eyes with overhead glare",
            },
          ]),
          resourcesJson: JSON.stringify([
            {
              title: "Window lighting guide",
              url: null,
              verifiedByWebSearch: false,
              searchQuery: "natural window portrait lighting 45 degrees",
              focusSection: "Key angle",
              whyReadThis: "Visualizes shadow falloff.",
            },
          ]),
        },
        {
          id: ids.c2Id,
          proposalId: ids.proposalId,
          milestoneId: ids.m1Id,
          orderIndex: 1,
          weekNumber: 2,
          dayNumber: 2,
          scheduledDateLabel: "Week 2 · Day 2",
          modality: "simulation",
          focusSummary: "Capture shadow-side reflector bounce.",
          jitGenerated: false,
          completed: false,
          title: "Reflector fill ratio drill",
          date: datePlusDays(7),
          durationMinutes: 40,
          instructions: "Capture shadow-side reflector bounce.",
          completionCriterion: "Complete reflector fill drill (40 min).",
        },
        {
          id: ids.c3Id,
          proposalId: ids.proposalId,
          milestoneId: ids.m2Id,
          orderIndex: 2,
          weekNumber: 3,
          dayNumber: 3,
          scheduledDateLabel: "Week 3 · Day 3",
          modality: "speaking",
          focusSummary: "Direct a subject in open shade.",
          jitGenerated: false,
          completed: false,
          title: "Open shade posing session",
          date: datePlusDays(14),
          durationMinutes: 45,
          instructions: "Direct a subject in open shade.",
          completionCriterion: "Complete open shade posing session (45 min).",
        },
      ]);
    });
  } finally {
    await ctx.cleanup();
  }
}

const usersToCleanup: string[] = [];
test.afterEach(async () => {
  const ctx = createE2eDb();
  try {
    for (const id of usersToCleanup.splice(0))
      await ctx.db.delete(user).where(eq(user.id, id));
  } finally {
    await ctx.cleanup();
  }
});

for (const locale of ["en", "pt-BR"] as const) {
  test(`v3 preview Coach, lock-on-confirm, Variant C studio, JIT study, session completion, Final Proof, and read-only preservation (${locale})`, async ({
    page,
    browser,
  }) => {
    const labels = COPY[locale];
    const learner = await signUp(page, locale);
    usersToCleanup.push(learner.id);
    const ids = await seedPendingGoalJourney(learner.id, locale);
    const roadmapUrl = `/${locale}/goals/${ids.goalId}/roadmap`;

    // 1. Pending roadmap state on /goals/[goalId]/roadmap
    await page.goto(roadmapUrl);
    await expect(page.getByText(labels.pending)).toBeVisible();

    // Complete pending proposal at DB boundary -> reload into Roadmap Preview
    await completePendingProposalWithV3Skeleton(ids);
    await page.reload();

    await expect(page.getByText(labels.previewBadge)).toBeVisible();
    const ribbon = page.getByRole("region", { name: labels.ribbonLabel });
    await expect(ribbon.getByText("Window Light Foundations")).toBeVisible();
    await expect(ribbon.getByText("Outdoor Shade Portraits")).toBeVisible();
    await expect(ribbon.getByText(labels.finalProofLabel)).toBeVisible();
    await assertDarkModeToggle(page, locale);
    await assertResponsiveViewports(page);

    // 2. Ask Coach to adjust the preview before confirming
    await page.route("**/api/goals/*/roadmap/coach", async (route) => {
      const reply = "Adjusted session 1 to 30 minutes.";
      const changeSummary = "Session 1 shortened to 30 min.";
      const dto = {
        id: ids.proposalId,
        goalId: ids.goalId,
        status: "completed",
        isActive: false,
        weekStart: weekStart(ids.today),
        timezone: "UTC",
        progressDayIndex: 0,
        finalProofTaken: false,
        finalProofScore: null,
        milestones: [
          {
            id: ids.m1Id,
            title: "Window Light Foundations",
            description: "Control soft directional window light.",
            targetDate: datePlusDays(20),
            competencyGoal: "Shoot consistent key-to-fill ratios indoors.",
            exitProof: "Deliver 3 portraits with clean catchlights.",
            topics: ["Key light angle", "Catchlights"],
            prerequisiteMilestoneIds: [],
          },
          {
            id: ids.m2Id,
            title: "Outdoor Shade Portraits",
            description: "Direct subjects in open shade.",
            targetDate: datePlusDays(45),
            competencyGoal:
              "Balance background brightness with subject exposure.",
            exitProof: "Deliver 2 environmental portraits.",
            topics: ["Open shade", "Subject posing"],
            prerequisiteMilestoneIds: [ids.m1Id],
          },
        ],
        challenges: [
          {
            id: ids.c1Id,
            milestoneId: ids.m1Id,
            title: "45-degree window key drill",
            date: ids.today,
            durationMinutes: 30,
            weekNumber: 1,
            dayNumber: 1,
            scheduledDateLabel: "Week 1 · Day 1",
            modality: "practice",
            focusSummary: "Shoot 5 angles near a north-facing window.",
            jitGenerated: true,
            completed: false,
            instructions: "Shoot 5 angles near a north-facing window.",
            completionCriterion: "Pick the clearest catchlight angle.",
          },
          {
            id: ids.c2Id,
            milestoneId: ids.m1Id,
            title: "Reflector fill ratio drill",
            date: datePlusDays(7),
            durationMinutes: 40,
            weekNumber: 2,
            dayNumber: 2,
            scheduledDateLabel: "Week 2 · Day 2",
            modality: "simulation",
            focusSummary: "Capture shadow-side reflector bounce.",
            jitGenerated: false,
            completed: false,
            instructions: "Capture shadow-side reflector bounce.",
            completionCriterion: "Complete reflector fill drill (40 min).",
          },
          {
            id: ids.c3Id,
            milestoneId: ids.m2Id,
            title: "Open shade posing session",
            date: datePlusDays(14),
            durationMinutes: 45,
            weekNumber: 3,
            dayNumber: 3,
            scheduledDateLabel: "Week 3 · Day 3",
            modality: "speaking",
            focusSummary: "Direct a subject in open shade.",
            jitGenerated: false,
            completed: false,
            instructions: "Direct a subject in open shade.",
            completionCriterion: "Complete open shade posing session (45 min).",
          },
        ],
      };

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          reply,
          changeSummary,
          changedNodeIds: [ids.c1Id],
          proposedContent: {
            milestones: dto.milestones,
            challenges: dto.challenges,
          },
          draftProposal: dto,
        }),
      });
    });

    await page
      .getByLabel(labels.coachInput)
      .fill("Shorten session 1 to 30 min");
    await page.getByRole("button", { name: labels.coachAdjust }).click();
    await expect(
      page.getByText("Adjusted session 1 to 30 minutes."),
    ).toBeVisible();
    await expect(
      page.getByText(labels.adjustedBadge, { exact: true }),
    ).toBeVisible();

    // Unroute coach mock so post-activation Coach API calls hit real backend
    await page.unroute("**/api/goals/*/roadmap/coach");

    // 3. Confirm and start roadmap -> Coach disappears & Coach API rejects active roadmap
    await page.getByRole("button", { name: labels.confirmAndStart }).click();
    await expect(page.getByText(labels.previewBadge)).toHaveCount(0);
    await expect(page.getByLabel(labels.coachInput)).toHaveCount(0);

    const coachAfterConfirmRes = await page.request.post(
      `/api/goals/${ids.goalId}/roadmap/coach`,
      {
        data: {
          prompt: "Try adjusting active roadmap",
          scope: { kind: "week" },
          currentContent: {
            milestones: [
              {
                id: ids.m1Id,
                title: "Window Light Foundations",
                description: "Control soft directional window light.",
                targetDate: datePlusDays(20),
                topics: ["Key light angle"],
              },
            ],
            challenges: [
              {
                id: ids.c1Id,
                milestoneId: ids.m1Id,
                title: "45-degree window key drill",
                date: ids.today,
                durationMinutes: 45,
                instructions: "Shoot 5 angles.",
                completionCriterion: "Done.",
              },
            ],
          },
          history: [],
          locale,
        },
      },
    );
    expect(coachAfterConfirmRes.status()).toBe(422);
    expect(await coachAfterConfirmRes.json()).toEqual({
      ok: false,
      errorCode: "NOT_READY",
    });

    // 4. Variant C active UI: --fita stripe on M1, locked M2 in drawer, Estúdio 7/5
    const m1Button = ribbon.getByRole("button", {
      name: /Window Light Foundations/,
    });
    const m2Button = ribbon.getByRole("button", {
      name: /Outdoor Shade Portraits/,
    });
    await expect(m1Button.locator(".bg-fita")).toHaveCount(1);
    await expect(m2Button.locator(".bg-fita")).toHaveCount(0);

    // Open locked Milestone 2 drawer -> verify no Start/Open launch buttons
    await m2Button.click();
    const m2Drawer = page.getByRole("dialog", {
      name: "Outdoor Shade Portraits",
    });
    await expect(m2Drawer).toBeVisible();
    await expect(m2Drawer.getByText("Open shade posing session")).toBeVisible();
    await expect(
      m2Drawer.getByRole("button", { name: labels.startSession }),
    ).toHaveCount(0);
    await m2Drawer.getByRole("button", { name: /Close|Fechar/i }).click();
    await expect(m2Drawer).toBeHidden();

    // Open Milestone 1 drawer -> verify Start button & JIT hint for session 2
    await m1Button.click();
    const m1Drawer = page.getByRole("dialog", {
      name: "Window Light Foundations",
    });
    await expect(m1Drawer).toBeVisible();
    await expect(
      m1Drawer.getByRole("button", { name: labels.startSession }),
    ).toBeVisible();
    await m1Drawer.getByRole("button", { name: /Close|Fechar/i }).click();
    await expect(m1Drawer).toBeHidden();

    await expect(page.getByText("0%")).toBeVisible();
    await expect(page.getByText(labels.sessionsCount(0, 3))).toBeVisible();
    await assertResponsiveViewports(page);

    // 5. Open Session 1 (pre-hydrated) -> toggle rubric -> Complete session and advance
    await page.getByRole("button", { name: labels.startNow }).click();
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "45-degree window key drill.",
      }),
    ).toBeVisible();
    await expect(
      page.getByText("Position your subject at 45 degrees from window light."),
    ).toBeVisible();

    const rubricBtn = page.getByRole("button", { name: /Defined catchlight/ });
    await expect(rubricBtn).toHaveAttribute("aria-pressed", "false");
    await rubricBtn.click();
    await expect(rubricBtn).toHaveAttribute("aria-pressed", "true");

    await page
      .getByLabel(labels.sessionNoteLabel)
      .fill("Clean catchlights at 45 deg.");
    await assertResponsiveViewports(page);

    await page.getByRole("button", { name: labels.completeAndAdvance }).click();

    // Progress advances to 33% (1/3 sessions) and Session 2 (On demand) becomes Next session
    await expect(page.getByText("33%")).toBeVisible();
    await expect(page.getByText(labels.sessionsCount(1, 3))).toBeVisible();
    await expect(page.getByText(labels.onDemand).first()).toBeVisible();

    // Verify /dashboard (Hoje.) reflects 1 of 3 sessions and links directly to today's JIT session
    await page.goto(`/${locale}/dashboard`);
    await expect(page.getByText(labels.dashboardProgress(1, 3))).toBeVisible();
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "Reflector fill ratio drill",
      }),
    ).toBeVisible();
    await assertDarkModeToggle(page, locale);
    await assertResponsiveViewports(page);

    // 6. Launch Session 2 (jitGenerated === false) -> real Server Action JIT hydration -> Complete session
    await page.getByRole("button", { name: labels.startTodaySession }).click();
    await expect(page).toHaveURL(
      new RegExp(`/${locale}/goals\\?goalId=${ids.goalId}&session=${ids.c2Id}`),
    );
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Reflector fill ratio drill.",
      }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByText(
        /Just-in-Time briefing|Briefing gerado sob demanda \(JIT\)/,
      ),
    ).toBeVisible({ timeout: 20_000 });

    await page.getByRole("button", { name: labels.completeAndAdvance }).click();

    // Milestone 1 is now complete -> Milestone 2 unlocks & gets the --fita stripe!
    await expect(page.getByText("67%")).toBeVisible();
    await expect(page.getByText(labels.sessionsCount(2, 3))).toBeVisible();
    await expect(m1Button.locator(".bg-fita")).toHaveCount(0);
    await expect(m2Button.locator(".bg-fita")).toHaveCount(1);

    // Verify Milestone 2 drawer now exposes Start button
    await m2Button.click();
    await expect(m2Drawer).toBeVisible();
    await expect(
      m2Drawer.getByRole("button", { name: labels.startSession }),
    ).toBeVisible();
    await m2Drawer.getByRole("button", { name: labels.startSession }).click();

    // 7. Complete Session 3 (JIT hydrated) -> Record Final Proof
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Open shade posing session.",
      }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByText(
        /Just-in-Time briefing|Briefing gerado sob demanda \(JIT\)/,
      ),
    ).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: labels.completeAndAdvance }).click();

    await expect(page.getByText("100%")).toBeVisible();
    await expect(page.getByText(labels.readyForProof)).toBeVisible();
    await page.getByRole("button", { name: labels.recordFinalProof }).click();

    const proofDialog = page.getByRole("dialog", {
      name: labels.finalProofDialogTitle,
    });
    await expect(proofDialog).toBeVisible();
    await proofDialog.getByLabel(labels.scoreLabel).fill("92");
    await proofDialog
      .getByRole("button", { name: labels.confirmFinalProof })
      .click();
    await expect(proofDialog).toBeHidden();
    await expect(page.getByText(labels.finalProofRecorded)).toBeVisible();
    await expect(page.getByText("92/100")).toBeVisible();
    await expect(page.getByText(/2 casual snapshots/)).toBeVisible();

    // 8. Access isolation: outsider gets 404
    const outsiderContext = await browser.newContext({
      baseURL: test.info().project.use.baseURL as string,
    });
    try {
      const outsiderPage = await outsiderContext.newPage();
      const outsider = await signUp(outsiderPage, locale);
      usersToCleanup.push(outsider.id);
      await outsiderPage.goto(roadmapUrl);
      await expect(
        outsiderPage.getByText("Window Light Foundations"),
      ).toHaveCount(0);
      await expect(outsiderPage.getByText("404")).toBeVisible();
    } finally {
      await outsiderContext.close();
    }

    // 9. Downgrade to Free -> read-only preservation on roadmap & session review
    const db = createE2eDb();
    try {
      await db.db
        .update(subscription)
        .set({ planKey: "free", status: "canceled" })
        .where(eq(subscription.userId, learner.id));
    } finally {
      await db.cleanup();
    }
    await page.goto(roadmapUrl);
    await expect(page.getByText(labels.upgradeBannerTitle)).toBeVisible();
    await expect(page.getByText(labels.finalProofRecorded)).toBeVisible();
    await expect(ribbon.getByText("Window Light Foundations")).toBeVisible();

    // Opening a completed session in read-only mode hides mutation CTA & links to billing
    await m1Button.click();
    await expect(m1Drawer).toBeVisible();
    await m1Drawer
      .getByRole("button")
      .filter({ hasText: /Review|Revisar/ })
      .first()
      .click();
    await expect(
      page.getByRole("button", { name: labels.completeAndAdvance }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: labels.manageSubscription }),
    ).toHaveAttribute("href", `/${locale}/billing`);
  });
}

test("Variant C Pending backlog (Pendências) displays missed earlier sessions when cursor advances past incomplete sessions", async ({
  page,
}) => {
  const learner = await signUp(page, "pt-BR");
  usersToCleanup.push(learner.id);
  const ids = await seedPendingGoalJourney(learner.id, "pt-BR");
  await completePendingProposalWithV3Skeleton(ids);

  const ctx = createE2eDb();
  try {
    await ctx.db
      .update(learningRoadmapProposal)
      .set({
        status: "active",
        progressDayIndex: 1,
      })
      .where(eq(learningRoadmapProposal.id, ids.proposalId));
  } finally {
    await ctx.cleanup();
  }

  await page.goto(`/pt-BR/goals?goalId=${ids.goalId}`);
  await expect(page.getByText(COPY["pt-BR"].pendingSessions)).toBeVisible();
  await expect(
    page.getByRole("button", { name: COPY["pt-BR"].resumeSession }),
  ).toBeVisible();
  await assertResponsiveViewports(page);
});
