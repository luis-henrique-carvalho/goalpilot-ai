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
import { assertNoHorizontalOverflow, createE2eDb } from "./helpers/e2e-harness";

type Locale = "en" | "pt-BR";

const copy = {
  en: {
    name: "Full name",
    email: "Email",
    password: "Password",
    confirm: "Confirm password",
    signup: "Create account",
    pending: "Preparing your roadmap",
    active: "Active roadmap",
    proposed: "Roadmap proposal",
    edit: "Edit proposal",
    duration: "Duration (minutes)",
    save: "Save changes",
    approve: "Approve roadmap",
    capacity: "The challenges exceed your available study time.",
    other: "Other goals this week",
    readOnly: "Read-only access",
    mastered: "Already mastered",
  },
  "pt-BR": {
    name: "Nome completo",
    email: "E-mail",
    password: "Senha",
    confirm: "Confirmar senha",
    signup: "Criar conta",
    pending: "Preparando seu roteiro",
    active: "Roteiro ativo",
    proposed: "Proposta de roteiro",
    edit: "Editar proposta",
    duration: "Duração (minutos)",
    save: "Salvar alterações",
    approve: "Aprovar roteiro",
    capacity: "Os desafios ultrapassam seu tempo disponível de estudo.",
    other: "Outras metas nesta semana",
    readOnly: "Acesso somente para leitura",
    mastered: "Já domino",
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
  const labels = copy[locale];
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

function roadmap(
  title: string,
  minutes: number,
  today: string,
  deadline: string,
) {
  const milestoneId = randomUUID();
  return {
    milestones: [
      {
        id: milestoneId,
        title,
        description: `Description for ${title}`,
        targetDate: deadline,
        topics: ["Portrait lighting"],
      },
    ],
    challenges: [
      {
        id: randomUUID(),
        milestoneId,
        title: `Practice ${title}`,
        date: today,
        durationMinutes: minutes,
        instructions: "Practice with natural light",
        completionCriterion: "Complete a portrait",
      },
    ],
  };
}

type E2eDb = ReturnType<typeof createE2eDb>["db"];
type E2eTx = Parameters<Parameters<E2eDb["transaction"]>[0]>[0];

async function seedProposalContent(
  db: E2eDb | E2eTx,
  proposalId: string,
  data: ReturnType<typeof roadmap>,
) {
  await db.insert(learningRoadmapMilestone).values(
    data.milestones.map((m, orderIndex) => ({
      id: m.id,
      proposalId,
      orderIndex,
      title: m.title,
      description: m.description,
      targetDate: m.targetDate,
      topicsJson: JSON.stringify(m.topics),
    })),
  );
  if (data.challenges.length > 0) {
    await db.insert(learningRoadmapChallenge).values(
      data.challenges.map((c, orderIndex) => ({
        id: c.id,
        proposalId,
        milestoneId: c.milestoneId,
        orderIndex,
        title: c.title,
        date: c.date,
        durationMinutes: c.durationMinutes,
        instructions: c.instructions,
        completionCriterion: c.completionCriterion,
      })),
    );
  }
}

async function seedJourney(userId: string, locale: Locale) {
  const ctx = createE2eDb();
  const goalId = randomUUID();
  const otherGoalId = randomUUID();
  const proposalId = randomUUID();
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
    await ctx.db.insert(learningGoal).values([
      {
        id: goalId,
        userId,
        outcome: "Photography portfolio",
        targetDate: deadline,
        successCriterion: "Ten portraits",
        firstChallenge: "Take a portrait",
      },
      {
        id: otherGoalId,
        userId,
        outcome: "Another learning goal",
        targetDate: deadline,
        successCriterion: "Practice regularly",
        firstChallenge: "First practice",
      },
    ]);
    const oldDate = new Date(Date.now() - 10_000);
    const activeProposalId = randomUUID();
    const otherActiveProposalId = randomUUID();
    await ctx.db.insert(learningRoadmapProposal).values([
      {
        id: activeProposalId,
        userId,
        goalId,
        locale,
        weekStart: start,
        timezone: "UTC",
        status: "active",
        createdAt: oldDate,
      },
      {
        id: otherActiveProposalId,
        userId,
        goalId: otherGoalId,
        locale,
        weekStart: start,
        timezone: "UTC",
        status: "active",
        createdAt: oldDate,
      },
      {
        id: proposalId,
        userId,
        goalId,
        locale,
        weekStart: start,
        timezone: "UTC",
        status: "pending",
        createdAt: new Date(),
      },
    ]);
    await seedProposalContent(
      ctx.db,
      activeProposalId,
      roadmap("Original milestone", 5, today, deadline),
    );
    await seedProposalContent(
      ctx.db,
      otherActiveProposalId,
      roadmap("Other goal milestone", 45, today, deadline),
    );
    return { goalId, proposalId, today, deadline };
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
  test(`roadmap recovery, edit and approval respect the shared schedule (${locale})`, async ({
    page,
    browser,
  }) => {
    const labels = copy[locale];
    const learner = await signUp(page, locale);
    usersToCleanup.push(learner.id);
    const { goalId, proposalId, today, deadline } = await seedJourney(
      learner.id,
      locale,
    );
    const url = `/${locale}/goals/${goalId}/roadmap`;
    await page.goto(url);
    const listLabel = locale === "en" ? "List" : "Lista";
    const milestoneButton =
      locale === "en"
        ? "Milestone 1: Original milestone"
        : "Marco 1: Original milestone";
    await expect(
      page.getByRole("button", { name: milestoneButton }),
    ).toBeVisible();
    await page.getByRole("button", { name: milestoneButton }).click();
    await expect(
      page.getByRole("dialog", {
        name: locale === "en" ? "Details" : "Detalhes",
      }),
    ).toHaveCount(0);
    const studyView = page.getByRole("region", {
      name: locale === "en" ? "Details" : "Detalhes",
    });
    await expect(studyView).toBeVisible();
    await expect(
      studyView.getByRole("navigation", {
        name: locale === "en" ? "Roadmap navigation" : "Navegação do roteiro",
      }),
    ).toBeVisible();
    await studyView
      .getByRole("button", {
        name: locale === "en" ? "Back to Map" : "Voltar ao Mapa",
      })
      .click();
    await expect(studyView).toHaveCount(0);
    await page.getByRole("button", { name: listLabel, exact: true }).click();
    await expect(page.getByText(labels.pending)).toBeVisible();
    await expect(
      page.getByText("Original milestone", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(labels.other)).toBeVisible();
    await page.goto(`/${locale}/goals`);
    await page.goto(url);
    await expect(page.getByText(labels.pending)).toBeVisible();
    // The job and its AI provider are tested separately; complete the pending job at its persisted output boundary.
    const ctx = createE2eDb();
    try {
      await ctx.db.transaction(async (tx) => {
        await tx
          .update(learningRoadmapProposal)
          .set({ status: "completed" })
          .where(eq(learningRoadmapProposal.id, proposalId));
        await seedProposalContent(
          tx,
          proposalId,
          roadmap("New milestone", 30, today, deadline),
        );
      });
    } finally {
      await ctx.cleanup();
    }
    await page
      .getByRole("button", {
        name: locale === "en" ? "Proposal 1" : "Proposta 1",
        exact: true,
      })
      .click({ timeout: 15_000 });
    await expect(
      page.getByText("New milestone", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Original milestone", { exact: true }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: labels.approve }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: labels.capacity }),
    ).toBeVisible();
    await page.getByRole("button", { name: labels.edit }).click();
    await page.getByLabel(labels.duration).fill("10");
    await page.getByRole("button", { name: labels.save }).click();
    await expect(
      page.getByRole("button", { name: labels.approve }),
    ).toBeVisible();
    await page
      .getByRole("checkbox", {
        name: new RegExp(`Portrait lighting.*${labels.mastered}`),
      })
      .first()
      .click();
    await expect(
      page
        .getByRole("checkbox", {
          name: new RegExp(`Portrait lighting.*${labels.mastered}`),
        })
        .first(),
    ).toBeChecked();
    await page.reload();
    await page
      .getByRole("button", {
        name: locale === "en" ? "Proposal 1" : "Proposta 1",
        exact: true,
      })
      .click();
    await expect(
      page
        .getByRole("checkbox", {
          name: new RegExp(`Portrait lighting.*${labels.mastered}`),
        })
        .first(),
    ).toBeChecked();
    await page.getByRole("button", { name: labels.approve }).click();
    await expect(
      page.getByRole("button", {
        name: locale === "en" ? "Active roadmap" : "Roteiro vigente",
        exact: true,
      }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.getByText("New milestone", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Original milestone", { exact: true }),
    ).toHaveCount(0);
    // Copy the active roadmap, edit a node in the inline Focused Study View on mobile, and protect unsaved changes.
    await page.setViewportSize({ width: 390, height: 844 });
    await page
      .getByRole("button", {
        name:
          locale === "en"
            ? "Create change proposal"
            : "Criar proposta de alteração",
      })
      .click();
    await expect(
      page.getByRole("button", {
        name: locale === "en" ? "Proposal 1" : "Proposta 1",
        exact: true,
      }),
    ).toHaveAttribute("aria-pressed", "true");
    await page
      .getByRole("button", {
        name:
          locale === "en"
            ? "View details: Practice New milestone"
            : "Ver detalhes: Practice New milestone",
      })
      .click();
    const challengeStudyView = page.getByRole("region", {
      name: locale === "en" ? "Details" : "Detalhes",
    });
    await expect(challengeStudyView).toBeVisible();
    await expect(
      challengeStudyView.getByRole("tab", {
        name: locale === "en" ? "1. Learn" : "1. Aprender",
      }),
    ).toBeVisible();
    await challengeStudyView
      .getByRole("tab", {
        name: locale === "en" ? "2. Practice" : "2. Praticar",
      })
      .click();
    await challengeStudyView
      .getByRole("tab", {
        name: locale === "en" ? "3. Verify" : "3. Verificar",
      })
      .click();
    await challengeStudyView
      .getByRole("button", {
        name: locale === "en" ? "Back to List" : "Voltar à Lista",
      })
      .click();
    await expect(challengeStudyView).toHaveCount(0);
    await page
      .getByRole("button", {
        name:
          locale === "en"
            ? "View details: New milestone"
            : "Ver detalhes: New milestone",
      })
      .click();
    await expect(
      page.getByRole("dialog", {
        name: locale === "en" ? "Details" : "Detalhes",
      }),
    ).toHaveCount(0);
    const mobileStudyView = page.getByRole("region", {
      name: locale === "en" ? "Details" : "Detalhes",
    });
    await expect(mobileStudyView).toBeVisible();
    await mobileStudyView
      .getByRole("button", {
        name: locale === "en" ? "Edit milestone" : "Editar marco",
      })
      .click();
    const titleField = mobileStudyView.getByLabel(
      locale === "en" ? "Title" : "Título",
      {
        exact: true,
      },
    );
    await titleField.fill("Edited milestone");
    await mobileStudyView
      .getByRole("button", {
        name: locale === "en" ? "Back to List" : "Voltar à Lista",
      })
      .click();
    const unsavedDialog = page.getByRole("alertdialog");
    await expect(unsavedDialog).toBeVisible();
    await unsavedDialog
      .getByRole("button", {
        name: locale === "en" ? "Continue editing" : "Continuar editando",
      })
      .click();
    await expect(titleField).toHaveValue("Edited milestone");
    await mobileStudyView
      .getByRole("button", {
        name: locale === "en" ? "Back to List" : "Voltar à Lista",
      })
      .click();
    await unsavedDialog.getByRole("button", { name: labels.save }).click();
    await expect(mobileStudyView).toHaveCount(0);
    await page
      .getByRole("button", {
        name: locale === "en" ? "Map" : "Mapa",
        exact: true,
      })
      .click();
    await page
      .getByRole("button", {
        name: locale === "en" ? "List" : "Lista",
        exact: true,
      })
      .click();
    await expect(
      page.getByText("Edited milestone", { exact: true }),
    ).toBeVisible();
    await assertNoHorizontalOverflow(page);
    const outsiderContext = await browser.newContext({
      baseURL: test.info().project.use.baseURL as string,
    });
    try {
      const outsiderPage = await outsiderContext.newPage();
      const outsider = await signUp(outsiderPage, locale);
      usersToCleanup.push(outsider.id);
      await outsiderPage.goto(url);
      await expect(
        outsiderPage.getByText("New milestone", { exact: true }),
      ).toHaveCount(0);
      await expect(outsiderPage.getByText("Photography portfolio")).toHaveCount(
        0,
      );
      await expect(outsiderPage.getByText("404")).toBeVisible();
    } finally {
      await outsiderContext.close();
    }
    const db = createE2eDb();
    try {
      await db.db
        .update(subscription)
        .set({ planKey: "free", status: "canceled" })
        .where(eq(subscription.userId, learner.id));
    } finally {
      await db.cleanup();
    }
    await page.reload();
    await expect(page.getByText(labels.readOnly)).toBeVisible();
    await expect(
      page.getByText("New milestone", { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: labels.edit })).toHaveCount(
      0,
    );
  });
}

test("coach refinement on active roadmap auto-clones, previews, applies, and saves while preserving active roadmap", async ({
  page,
}) => {
  const learner = await signUp(page, "en");
  usersToCleanup.push(learner.id);

  const ctx = createE2eDb();
  const goalId = randomUUID();
  const activeProposalId = randomUUID();
  const today = datePlusDays(0);
  const deadline = datePlusDays(60);
  const start = weekStart(today);
  const activeData = roadmap("Active milestone", 40, today, deadline);

  try {
    await ctx.db.insert(subscription).values({
      id: randomUUID(),
      userId: learner.id,
      stripeCustomerId: `cus_${randomUUID()}`,
      stripeSubscriptionId: `sub_${randomUUID()}`,
      planKey: "pro",
      status: "active",
      currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000),
    });
    await ctx.db.insert(studySchedule).values({
      id: randomUUID(),
      userId: learner.id,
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
      userId: learner.id,
      outcome: "Photography portfolio",
      targetDate: deadline,
      successCriterion: "Ten portraits",
      firstChallenge: "Take a portrait",
    });
    await ctx.db.insert(learningRoadmapProposal).values({
      id: activeProposalId,
      userId: learner.id,
      goalId,
      locale: "en",
      weekStart: start,
      timezone: "UTC",
      status: "active",
      createdAt: new Date(Date.now() - 10_000),
    });
    await seedProposalContent(ctx.db, activeProposalId, activeData);
  } finally {
    await ctx.cleanup();
  }

  const clonedProposalId = randomUUID();
  const clonedMilestoneId = randomUUID();
  const clonedChallengeId = randomUUID();

  await page.route("**/api/goals/*/roadmap/coach", async (route) => {
    const dbCtx = createE2eDb();
    try {
      await dbCtx.db.transaction(async (tx) => {
        await tx.insert(learningRoadmapProposal).values({
          id: clonedProposalId,
          userId: learner.id,
          goalId,
          parentProposalId: activeProposalId,
          locale: "en",
          weekStart: start,
          timezone: "UTC",
          status: "completed",
          createdAt: new Date(),
        });
        await seedProposalContent(tx, clonedProposalId, {
          milestones: [
            {
              id: clonedMilestoneId,
              title: activeData.milestones[0].title,
              description: activeData.milestones[0].description,
              targetDate: deadline,
              topics: activeData.milestones[0].topics,
            },
          ],
          challenges: [
            {
              id: clonedChallengeId,
              milestoneId: clonedMilestoneId,
              title: activeData.challenges[0].title,
              date: today,
              durationMinutes: 40,
              instructions: activeData.challenges[0].instructions,
              completionCriterion: activeData.challenges[0].completionCriterion,
            },
          ],
        });
      });
    } finally {
      await dbCtx.cleanup();
    }

    const clonedDraftDto = {
      id: clonedProposalId,
      goalId,
      parentProposalId: activeProposalId,
      status: "completed",
      isActive: false,
      weekStart: start,
      timezone: "UTC",
      milestones: [
        {
          id: clonedMilestoneId,
          title: activeData.milestones[0].title,
          description: activeData.milestones[0].description,
          targetDate: deadline,
          topics: activeData.milestones[0].topics,
        },
      ],
      challenges: [
        {
          id: clonedChallengeId,
          milestoneId: clonedMilestoneId,
          title: activeData.challenges[0].title,
          date: today,
          durationMinutes: 40,
          instructions: activeData.challenges[0].instructions,
          completionCriterion: activeData.challenges[0].completionCriterion,
        },
      ],
    };

    const proposedContent = {
      milestones: clonedDraftDto.milestones,
      challenges: [
        {
          ...clonedDraftDto.challenges[0],
          title: "Lighter natural light drill",
          durationMinutes: 20,
        },
      ],
    };

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        reply: "Shortened today's challenge to 20 minutes.",
        changeSummary: "Updated today's challenge to 20 min.",
        changedNodeIds: [clonedChallengeId],
        proposedContent,
        draftProposal: clonedDraftDto,
      }),
    });
  });

  await page.goto(`/en/goals/${goalId}/roadmap`);
  await page.getByRole("button", { name: "List", exact: true }).click();
  await expect(
    page.getByText("Practice Active milestone", { exact: true }),
  ).toBeVisible();

  await page
    .getByLabel("Adjust roadmap with Coach")
    .fill("Make today's session 20 minutes");
  await page.getByRole("button", { name: "Propose adjustment" }).click();

  await expect(
    page.getByRole("button", { name: "Proposal 1", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");

  const previewBanner = page.getByRole("region", {
    name: "Preview of Coach’s suggested adjustment",
  });
  await expect(previewBanner).toBeVisible();
  await expect(
    previewBanner.getByText("Shortened today's challenge to 20 minutes."),
  ).toBeVisible();

  const highlightedNode = page.getByRole("button", {
    name: "View details: Lighter natural light drill",
  });
  await expect(highlightedNode).toHaveAttribute("data-highlighted", "true");

  await previewBanner.getByRole("button", { name: "Apply to draft" }).click();
  await expect(previewBanner).toHaveCount(0);

  const unsavedNotice = page.getByRole("status").filter({
    hasText: "Coach changes applied to draft.",
  });
  await expect(unsavedNotice).toBeVisible();
  await unsavedNotice.getByRole("button", { name: "Save changes" }).click();
  await expect(unsavedNotice).toHaveCount(0);

  await page.reload();
  await page.getByRole("button", { name: "Proposal 1", exact: true }).click();
  await expect(
    page.getByText("Lighter natural light drill", { exact: true }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: "Active roadmap", exact: true })
    .click();
  await expect(
    page.getByText("Practice Active milestone", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Lighter natural light drill", { exact: true }),
  ).toHaveCount(0);
});
