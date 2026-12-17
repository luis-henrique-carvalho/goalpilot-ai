import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { createEmailVerificationToken } from "better-auth/api";
import { eq } from "drizzle-orm";
import {
  learningAnalyticsEvent,
  learningGoal,
  studySchedule,
  subscription,
  user,
  verification,
} from "../src/db/schema";
import { assertNoHorizontalOverflow, createE2eDb } from "./helpers/e2e-harness";

type SupportedLocale = "en" | "pt-BR";

interface LocaleCopy {
  browserLocale: string;
  timezone: string;
  signUp: {
    fullNameLabel: string;
    emailLabel: string;
    passwordLabel: string;
    confirmPasswordLabel: string;
    submitButton: string;
  };
  gate: {
    badge: string;
    title: string;
    upgradeCta: string;
  };
  coach: {
    inputLabel: string;
    sendButton: string;
    feasibilityNoteLabel: string;
    errorTitle: string;
    retryButton: string;
    manualFallbackHint: string;
    userPrompt: string;
    coachReply: string;
    coachFeasibilityNote: string;
    fallbackPrompt: string;
  };
  summary: {
    outcomeLabel: string;
    targetDateLabel: string;
    successCriterionLabel: string;
    baselineValueLabel: string;
    baselinePending: string;
    firstChallengeLabel: string;
    submitButton: string;
    timezoneLabel: string;
    prefilledBadge: string;
    prefilledHint: string;
    days: {
      monday: string;
      tuesday: string;
      wednesday: string;
      thursday: string;
      friday: string;
      saturday: string;
      sunday: string;
    };
  };
  feasibility: {
    deadlineTooShortTitle: string;
  };
  workspace: {
    coachTab: string;
    summaryTab: string;
    updatedBadge: string;
  };
  overview: {
    title: string;
    oneGoalCount: string;
    weeklyHoursBeforeEdit: string;
    manageCta: string;
    newGoalCta: string;
  };
  dashboard: {
    newGoalCta: string;
    scheduleCardTitle: string;
    emptyTitle: string;
    scheduleEmptyTitle: string;
    weeklyTotalBeforeEdit: string;
    weeklyTotalAfterEdit: string;
    weeklyTotalAfterSecondGoal: string;
    editTriggerButton: string;
    editDialogTitle: string;
    editTargetDateLabel: string;
    editSaveButton: string;
    editCancelButton: string;
    deleteTriggerButton: string;
    deleteTitle: string;
    deleteConfirmButton: string;
    readOnlyBadge: string;
    cardReadOnlyLabel: string;
    upgradeBannerTitle: string;
    upgradeBannerCta: string;
    cardUpgradeCta: string;
  };
  goals: {
    firstOutcome: string;
    firstCurrentLevel: string;
    firstCriterion: string;
    firstTargetValue: string;
    firstChallenge: string;
    secondOutcome: string;
    secondCriterion: string;
    secondChallenge: string;
    secondLongBaseline: string;
  };
}

const LOCALE_COPY: Record<SupportedLocale, LocaleCopy> = {
  en: {
    browserLocale: "en-US",
    timezone: "America/New_York",
    signUp: {
      fullNameLabel: "Full name",
      emailLabel: "Email",
      passwordLabel: "Password",
      confirmPasswordLabel: "Confirm password",
      submitButton: "Create account",
    },
    gate: {
      badge: "Pro required",
      title: "Pro Subscription required",
      upgradeCta: "Upgrade in Billing",
    },
    coach: {
      inputLabel: "Message to Coach",
      sendButton: "Send",
      feasibilityNoteLabel: "Coach feasibility note",
      errorTitle: "Coach is temporarily unavailable",
      retryButton: "Retry",
      manualFallbackHint:
        "Manual fallback ready: every field in the Goal summary can be edited and saved without AI.",
      userPrompt:
        "I want to build a 10-portrait natural light photography portfolio in one week.",
      coachReply:
        "I populated your Goal summary, and flagged that a 1-week deadline is likely too tight for 10 portraits.",
      coachFeasibilityNote:
        "Consider extending your target date so your weekly Study Schedule supports this scope.",
      fallbackPrompt: "Help me structure a TypeScript testing goal.",
    },
    summary: {
      outcomeLabel: "Desired outcome",
      targetDateLabel: "Target date",
      successCriterionLabel: "Success criterion",
      baselineValueLabel: "Baseline (optional)",
      baselinePending: "Pending",
      firstChallengeLabel: "Agreed first Challenge",
      submitButton: "Save Learning Goal",
      timezoneLabel: "Timezone (IANA)",
      prefilledBadge: "Shared schedule loaded",
      prefilledHint:
        "Pre-filled from your existing Study Schedule. Updates here apply across all your Learning Goals.",
      days: {
        monday: "Mon",
        tuesday: "Tue",
        wednesday: "Wed",
        thursday: "Thu",
        friday: "Fri",
        saturday: "Sat",
        sunday: "Sun",
      },
    },
    feasibility: {
      deadlineTooShortTitle: "Timeline may be too tight",
    },
    workspace: {
      coachTab: "Coach",
      summaryTab: "Summary",
      updatedBadge: "Updated",
    },
    overview: {
      title: "Learning Goals",
      oneGoalCount: "1 active goal",
      weeklyHoursBeforeEdit: "3.5h / week",
      manageCta: "Manage goals",
      newGoalCta: "New goal",
    },
    dashboard: {
      newGoalCta: "New Goal",
      scheduleCardTitle: "Study Schedule",
      emptyTitle: "No Learning Goals yet",
      scheduleEmptyTitle: "No Study Schedule configured",
      weeklyTotalBeforeEdit: "3.5h / week (210 min)",
      weeklyTotalAfterEdit: "4.5h / week (270 min)",
      weeklyTotalAfterSecondGoal: "6h / week (360 min)",
      editTriggerButton: "Edit",
      editDialogTitle: "Edit Learning Goal",
      editTargetDateLabel: "Target date",
      editSaveButton: "Save changes",
      editCancelButton: "Cancel",
      deleteTriggerButton: "Delete",
      deleteTitle: "Delete Learning Goal?",
      deleteConfirmButton: "Delete goal",
      readOnlyBadge: "Read-only",
      cardReadOnlyLabel: "Read-only mode",
      upgradeBannerTitle: "Pro Subscription required to create or edit goals",
      upgradeBannerCta: "View plans in Billing",
      cardUpgradeCta: "Upgrade to edit",
    },
    goals: {
      firstOutcome: "Build a 10-portrait natural light photography portfolio",
      firstCurrentLevel: "Comfortable with auto mode",
      firstCriterion: "10 portraits reviewed against lighting rubric",
      firstTargetValue: "10 completed portraits",
      firstChallenge: "Take 1 portrait in soft morning window light",
      secondOutcome: "Ship end-to-end Playwright coverage for core workflows",
      secondCriterion: "All critical routes verified across locales",
      secondChallenge: "Write the first authenticated navigation test",
      secondLongBaseline:
        "Completed 18 of 30 timed diagnostic drills across 3 lighting setups without reference",
    },
  },
  "pt-BR": {
    browserLocale: "pt-BR",
    timezone: "America/Sao_Paulo",
    signUp: {
      fullNameLabel: "Nome completo",
      emailLabel: "E-mail",
      passwordLabel: "Senha",
      confirmPasswordLabel: "Confirmar senha",
      submitButton: "Criar conta",
    },
    gate: {
      badge: "Requer Pro",
      title: "Assinatura Pro necessária",
      upgradeCta: "Fazer upgrade em Assinatura",
    },
    coach: {
      inputLabel: "Mensagem para o Coach",
      sendButton: "Enviar",
      feasibilityNoteLabel: "Nota de viabilidade do Coach",
      errorTitle: "Coach temporariamente indisponível",
      retryButton: "Tentar novamente",
      manualFallbackHint:
        "Preenchimento manual disponível: todos os campos do resumo da meta podem ser editados e salvos sem IA.",
      userPrompt:
        "Quero montar um portfólio de 10 retratos em luz natural em uma semana.",
      coachReply:
        "Preenchi o resumo da sua meta e sinalizei que um prazo de 1 semana pode ficar apertado para 10 retratos.",
      coachFeasibilityNote:
        "Considere estender a data-alvo para alinhar o escopo com sua Agenda de estudos semanal.",
      fallbackPrompt: "Me ajude a estruturar uma meta de TypeScript.",
    },
    summary: {
      outcomeLabel: "Resultado desejado",
      targetDateLabel: "Data-alvo",
      successCriterionLabel: "Critério de sucesso",
      baselineValueLabel: "Linha de base (opcional)",
      baselinePending: "Pendente",
      firstChallengeLabel: "Primeiro Desafio combinado",
      submitButton: "Salvar meta de aprendizagem",
      timezoneLabel: "Fuso horário (IANA)",
      prefilledBadge: "Agenda compartilhada carregada",
      prefilledHint:
        "Preenchida com sua Agenda de estudos atual. Alterações aqui valem para todas as suas Metas de aprendizagem.",
      days: {
        monday: "Seg",
        tuesday: "Ter",
        wednesday: "Qua",
        thursday: "Qui",
        friday: "Sex",
        saturday: "Sáb",
        sunday: "Dom",
      },
    },
    feasibility: {
      deadlineTooShortTitle: "O prazo pode estar apertado",
    },
    workspace: {
      coachTab: "Coach",
      summaryTab: "Resumo",
      updatedBadge: "Atualizado",
    },
    overview: {
      title: "Metas de aprendizagem",
      oneGoalCount: "1 meta ativa",
      weeklyHoursBeforeEdit: "3.5h / semana",
      manageCta: "Gerenciar metas",
      newGoalCta: "Nova meta",
    },
    dashboard: {
      newGoalCta: "Nova meta",
      scheduleCardTitle: "Agenda de estudos",
      emptyTitle: "Nenhuma Meta de aprendizagem ainda",
      scheduleEmptyTitle: "Nenhuma Agenda de estudos configurada",
      weeklyTotalBeforeEdit: "3.5h / semana (210 min)",
      weeklyTotalAfterEdit: "4.5h / semana (270 min)",
      weeklyTotalAfterSecondGoal: "6h / semana (360 min)",
      editTriggerButton: "Editar",
      editDialogTitle: "Editar Meta de aprendizagem",
      editTargetDateLabel: "Data-alvo",
      editSaveButton: "Salvar alterações",
      editCancelButton: "Cancelar",
      deleteTriggerButton: "Excluir",
      deleteTitle: "Excluir Meta de aprendizagem?",
      deleteConfirmButton: "Excluir meta",
      readOnlyBadge: "Somente leitura",
      cardReadOnlyLabel: "Modo somente leitura",
      upgradeBannerTitle:
        "Assinatura Pro necessária para criar ou editar metas",
      upgradeBannerCta: "Ver planos em Assinatura",
      cardUpgradeCta: "Fazer upgrade para editar",
    },
    goals: {
      firstOutcome: "Montar portfólio com 10 retratos em luz natural",
      firstCurrentLevel: "Confortável no modo automático",
      firstCriterion: "10 retratos avaliados com rubrica de iluminação",
      firstTargetValue: "10 retratos concluídos",
      firstChallenge: "Fotografar 1 retrato com luz suave da janela",
      secondOutcome: "Dominar conversação técnica em inglês no trabalho",
      secondCriterion: "Conduzir 3 reuniões semanais em inglês sem roteiro",
      secondChallenge: "Gravar resumo falado de 2 minutos sobre o projeto",
      secondLongBaseline:
        "Concluiu 18 de 30 exercícios cronometrados de diagnóstico em 3 cenários de luz sem guia",
    },
  },
};

function resolveBetterAuthSecret(): string {
  if (process.env.BETTER_AUTH_SECRET) {
    return process.env.BETTER_AUTH_SECRET;
  }

  const envPath = path.resolve(process.cwd(), ".env");
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, "utf8");
    for (const line of content.split(/\r?\n/)) {
      const match = line.match(/^BETTER_AUTH_SECRET=(.*)$/);
      if (match) {
        return match[1].trim().replace(/^["']|["']$/g, "");
      }
    }
  }

  throw new Error("BETTER_AUTH_SECRET is not set in environment or .env");
}

function addDaysIso(days: number): string {
  const target = new Date(Date.now() + days * 86_400_000);
  const year = String(target.getUTCFullYear()).padStart(4, "0");
  const month = String(target.getUTCMonth() + 1).padStart(2, "0");
  const day = String(target.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatExpectedCalendarDate(
  isoDate: string,
  locale: SupportedLocale,
): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

async function assertNoOverflowDesktopAndMobile(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 });
  await assertNoHorizontalOverflow(page);

  await page.setViewportSize({ width: 390, height: 844 });
  await assertNoHorizontalOverflow(page);

  await page.setViewportSize({ width: 1440, height: 900 });
}

async function assertElementNoHorizontalOverflow(
  locator: Locator,
  viewportWidth: number,
): Promise<void> {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  if (!box) {
    return;
  }
  expect(box.x).toBeGreaterThanOrEqual(-1);
  expect(box.x + box.width).toBeLessThanOrEqual(viewportWidth + 1);

  const metrics = await locator.evaluate((el) => ({
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
}

async function assertChildContainedInCard(
  child: Locator,
  card: Locator,
): Promise<void> {
  await expect(child).toBeVisible();
  const [childBox, cardBox] = await Promise.all([
    child.boundingBox(),
    card.boundingBox(),
  ]);
  expect(childBox).not.toBeNull();
  expect(cardBox).not.toBeNull();
  if (!childBox || !cardBox) {
    return;
  }

  expect(childBox.x).toBeGreaterThanOrEqual(cardBox.x - 1);
  expect(childBox.x + childBox.width).toBeLessThanOrEqual(
    cardBox.x + cardBox.width + 1,
  );

  const metrics = await child.evaluate((el) => ({
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
}

async function signUpAndVerifyUser(
  page: Page,
  options: {
    locale: SupportedLocale;
    name: string;
    email: string;
    password: string;
    callbackURL: string;
  },
): Promise<string> {
  const copy = LOCALE_COPY[options.locale];
  await page.goto(`/${options.locale}/sign-up`);
  await page.getByLabel(copy.signUp.fullNameLabel).fill(options.name);
  await page
    .getByLabel(copy.signUp.emailLabel, { exact: true })
    .fill(options.email);
  await page
    .getByLabel(copy.signUp.passwordLabel, { exact: true })
    .fill(options.password);
  await page
    .getByLabel(copy.signUp.confirmPasswordLabel, { exact: true })
    .fill(options.password);
  await page.getByRole("button", { name: copy.signUp.submitButton }).click();

  await expect(page).toHaveURL(
    new RegExp(
      `/${options.locale}/verify-email\\?email=${encodeURIComponent(options.email)}`,
    ),
  );

  const secret = resolveBetterAuthSecret();
  const token = await createEmailVerificationToken(secret, options.email);
  await page.goto(
    `/api/auth/verify-email?token=${encodeURIComponent(token)}&callbackURL=${encodeURIComponent(options.callbackURL)}`,
  );

  const dbCtx = createE2eDb();
  try {
    const [created] = await dbCtx.db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, options.email))
      .limit(1);

    if (!created) {
      throw new Error(`Expected verified user row for ${options.email}`);
    }
    return created.id;
  } finally {
    await dbCtx.cleanup();
  }
}

async function seedActiveProSubscription(userId: string): Promise<void> {
  const dbCtx = createE2eDb();
  try {
    await dbCtx.db.insert(subscription).values({
      id: `sub_e2e_${randomUUID()}`,
      userId,
      stripeCustomerId: `cus_e2e_${randomUUID()}`,
      stripeSubscriptionId: `sub_stripe_e2e_${randomUUID()}`,
      stripePriceId: "price_e2e_pro_monthly",
      planKey: "pro",
      billingInterval: "month",
      status: "active",
      trialUsed: false,
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: false,
    });
  } finally {
    await dbCtx.cleanup();
  }
}

async function downgradeSubscriptionToCanceled(userId: string): Promise<void> {
  const dbCtx = createE2eDb();
  try {
    await dbCtx.db
      .update(subscription)
      .set({
        planKey: "free",
        status: "canceled",
      })
      .where(eq(subscription.userId, userId));
  } finally {
    await dbCtx.cleanup();
  }
}

async function cleanupUsersByEmail(emails: string[]): Promise<void> {
  if (emails.length === 0) {
    return;
  }

  const dbCtx = createE2eDb();
  try {
    for (const email of emails) {
      const [existingUser] = await dbCtx.db
        .select({ id: user.id })
        .from(user)
        .where(eq(user.email, email))
        .limit(1);

      if (existingUser) {
        await dbCtx.db
          .delete(verification)
          .where(eq(verification.value, existingUser.id));
        await dbCtx.db
          .delete(learningAnalyticsEvent)
          .where(eq(learningAnalyticsEvent.userId, existingUser.id));
        await dbCtx.db
          .delete(learningGoal)
          .where(eq(learningGoal.userId, existingUser.id));
        await dbCtx.db
          .delete(studySchedule)
          .where(eq(studySchedule.userId, existingUser.id));
        await dbCtx.db
          .delete(subscription)
          .where(eq(subscription.userId, existingUser.id));
      }

      await dbCtx.db
        .delete(verification)
        .where(eq(verification.identifier, email));
      await dbCtx.db.delete(user).where(eq(user.email, email));
    }
  } finally {
    await dbCtx.cleanup();
  }
}

async function runFullSubscriberJourney(
  page: Page,
  locale: SupportedLocale,
  createdEmails: string[],
): Promise<{ userEmail: string; firstGoalOutcome: string }> {
  const copy = LOCALE_COPY[locale];
  const email = `e2e-goals-${locale.toLowerCase()}-${randomUUID()}@example.com`;
  createdEmails.push(email);

  const userId = await signUpAndVerifyUser(page, {
    locale,
    name: `Learner ${locale}`,
    email,
    password: "GoalPilotPassword123!",
    callbackURL: `/${locale}/dashboard`,
  });

  await expect(page).toHaveURL(new RegExp(`/${locale}/dashboard$`));
  await seedActiveProSubscription(userId);
  await page.reload();

  await page.getByRole("button", { name: copy.overview.newGoalCta }).click();
  await expect(page).toHaveURL(new RegExp(`/${locale}/goals/new$`));

  const infeasibleTargetDate = addDaysIso(7);
  const feasibleTargetDate = addDaysIso(90);
  const updatedTargetDate = addDaysIso(120);
  const secondGoalTargetDate = addDaysIso(105);

  const capturedPayloads: Array<{ locale?: string; messages?: unknown[] }> = [];
  let diagnosticMode: "success" | "unavailable" = "success";

  await page.route("**/api/diagnostic", async (route) => {
    const requestBody = route.request().postDataJSON() as {
      locale?: string;
      messages?: unknown[];
    };
    capturedPayloads.push(requestBody);

    if (diagnosticMode === "unavailable") {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          ok: false,
          errorCode: "AI_UNAVAILABLE",
        }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        reply: copy.coach.coachReply,
        draftUpdates: {
          outcome: copy.goals.firstOutcome,
          targetDate: infeasibleTargetDate,
          currentLevel: copy.goals.firstCurrentLevel,
          successCriterion: copy.goals.firstCriterion,
          targetValue: copy.goals.firstTargetValue,
          baselineValue: "",
          baselineStatus: "pending",
          firstChallenge: copy.goals.firstChallenge,
        },
        feasibilityNote: copy.coach.coachFeasibilityNote,
        readyToConfirm: true,
        meta: {
          provider: "openai",
          model: "gpt-4o-mini",
          durationMs: 120,
        },
      }),
    });
  });

  // Turn 1: AI Coach populates live summary card with an infeasible target date
  await page.getByLabel(copy.coach.inputLabel).fill(copy.coach.userPrompt);
  await page.getByRole("button", { name: copy.coach.sendButton }).click();

  await expect(page.getByText(copy.coach.coachReply)).toBeVisible();
  await expect(page.getByText(copy.coach.feasibilityNoteLabel)).toBeVisible();
  await expect(page.getByText(copy.coach.coachFeasibilityNote)).toBeVisible();

  expect(capturedPayloads).toHaveLength(1);
  expect(capturedPayloads[0]?.locale).toBe(locale);

  await expect(page.getByLabel(copy.summary.outcomeLabel)).toHaveValue(
    copy.goals.firstOutcome,
  );
  await expect(page.getByLabel(copy.summary.targetDateLabel)).toHaveValue(
    infeasibleTargetDate,
  );
  await expect(page.getByLabel(copy.summary.successCriterionLabel)).toHaveValue(
    copy.goals.firstCriterion,
  );
  await expect(page.getByLabel(copy.summary.firstChallengeLabel)).toHaveValue(
    copy.goals.firstChallenge,
  );
  await expect(page.getByLabel(copy.summary.baselineValueLabel)).toHaveValue(
    "",
  );
  await expect(
    page.getByText(copy.summary.baselinePending, { exact: true }),
  ).toBeVisible();

  // Fill Monday–Sunday Study Schedule (210 min/week) and timezone
  await page.getByLabel(copy.summary.days.monday, { exact: true }).fill("30");
  await page.getByLabel(copy.summary.days.tuesday, { exact: true }).fill("30");
  await page
    .getByLabel(copy.summary.days.wednesday, { exact: true })
    .fill("30");
  await page.getByLabel(copy.summary.days.thursday, { exact: true }).fill("30");
  await page.getByLabel(copy.summary.days.friday, { exact: true }).fill("30");
  await page.getByLabel(copy.summary.days.saturday, { exact: true }).fill("45");
  await page.getByLabel(copy.summary.days.sunday, { exact: true }).fill("15");
  await page.getByLabel(copy.summary.timezoneLabel).fill(copy.timezone);

  // 7 days at 210 min/week (~3.5h) < 10h triggers feasibility warning alert
  await expect(
    page.getByText(copy.feasibility.deadlineTooShortTitle),
  ).toBeVisible();

  // Adjust deadline to a feasible future date and verify warning clears
  await page.getByLabel(copy.summary.targetDateLabel).fill(feasibleTargetDate);
  await expect(
    page.getByText(copy.feasibility.deadlineTooShortTitle),
  ).toHaveCount(0);

  await assertNoOverflowDesktopAndMobile(page);

  await page.getByRole("button", { name: copy.summary.submitButton }).click();
  await expect(page).toHaveURL(new RegExp(`/${locale}/goals$`));

  // Verify saved Goal #1 and shared Study Schedule on /goals
  await expect(page.getByText(copy.goals.firstOutcome)).toBeVisible();
  await expect(
    page.getByText(formatExpectedCalendarDate(feasibleTargetDate, locale)),
  ).toBeVisible();
  await expect(
    page.getByText(copy.summary.baselinePending, { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(copy.goals.firstChallenge)).toBeVisible();
  await expect(
    page.getByText(copy.dashboard.scheduleCardTitle, { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(copy.timezone, { exact: true })).toBeVisible();
  await expect(
    page.getByText(copy.dashboard.weeklyTotalBeforeEdit),
  ).toBeVisible();

  await assertNoOverflowDesktopAndMobile(page);

  // Verify /dashboard overview card reflects saved goal count & weekly hours and links to /goals
  await page.goto(`/${locale}/dashboard`);
  await expect(page).toHaveURL(new RegExp(`/${locale}/dashboard$`));
  await expect(page.getByText(copy.overview.oneGoalCount)).toBeVisible();
  await expect(
    page.getByText(copy.overview.weeklyHoursBeforeEdit),
  ).toBeVisible();
  await expect(page.getByText(copy.timezone, { exact: true })).toBeVisible();
  const manageGoalsLink = page.getByRole("button", {
    name: copy.overview.manageCta,
  });
  await expect(manageGoalsLink).toHaveAttribute("href", `/${locale}/goals`);
  await assertNoOverflowDesktopAndMobile(page);

  await manageGoalsLink.click();
  await expect(page).toHaveURL(new RegExp(`/${locale}/goals$`));

  // Edit Goal #1 targetDate and Monday minutes, save, and verify across reload
  await page
    .getByRole("button", {
      name: `${copy.dashboard.editTriggerButton} ${copy.goals.firstOutcome}`,
    })
    .click();

  const editDialog = page.getByRole("dialog", {
    name: copy.dashboard.editDialogTitle,
  });
  await expect(editDialog).toBeVisible();
  await editDialog
    .getByLabel(copy.dashboard.editTargetDateLabel)
    .fill(updatedTargetDate);
  await editDialog
    .getByLabel(copy.summary.days.monday, { exact: true })
    .fill("90");
  await editDialog
    .getByRole("button", { name: copy.dashboard.editSaveButton })
    .click();

  await expect(editDialog).toBeHidden();
  await expect(
    page.getByText(formatExpectedCalendarDate(updatedTargetDate, locale)),
  ).toBeVisible();
  await expect(
    page.getByText(copy.dashboard.weeklyTotalAfterEdit),
  ).toBeVisible();

  await page.reload();
  await expect(
    page.getByText(formatExpectedCalendarDate(updatedTargetDate, locale)),
  ).toBeVisible();
  await expect(
    page.getByText(copy.dashboard.weeklyTotalAfterEdit),
  ).toBeVisible();

  // Navigate to /goals/new for Goal #2: verify shared schedule pre-fill + 503 AI fallback
  diagnosticMode = "unavailable";
  await page.getByRole("button", { name: copy.dashboard.newGoalCta }).click();
  await expect(page).toHaveURL(new RegExp(`/${locale}/goals/new$`));

  await expect(page.getByText(copy.summary.prefilledBadge)).toBeVisible();
  await expect(page.getByText(copy.summary.prefilledHint)).toBeVisible();
  await expect(
    page.getByLabel(copy.summary.days.monday, { exact: true }),
  ).toHaveValue("90");
  await expect(
    page.getByLabel(copy.summary.days.saturday, { exact: true }),
  ).toHaveValue("45");
  await expect(
    page.getByLabel(copy.summary.days.sunday, { exact: true }),
  ).toHaveValue("15");
  await expect(page.getByLabel(copy.summary.timezoneLabel)).toHaveValue(
    copy.timezone,
  );

  // Trigger 503 AI_UNAVAILABLE and verify Retry alert while completing Goal #2 manually
  await page.getByLabel(copy.coach.inputLabel).fill(copy.coach.fallbackPrompt);
  await page.getByRole("button", { name: copy.coach.sendButton }).click();

  await expect(page.getByText(copy.coach.errorTitle)).toBeVisible();
  await expect(
    page.getByRole("button", { name: copy.coach.retryButton }),
  ).toBeVisible();
  await expect(page.getByText(copy.coach.manualFallbackHint)).toBeVisible();

  await page
    .getByLabel(copy.summary.outcomeLabel)
    .fill(copy.goals.secondOutcome);
  await page
    .getByLabel(copy.summary.targetDateLabel)
    .fill(secondGoalTargetDate);
  await page
    .getByLabel(copy.summary.successCriterionLabel)
    .fill(copy.goals.secondCriterion);
  await page
    .getByLabel(copy.summary.baselineValueLabel)
    .fill(copy.goals.secondLongBaseline);
  await page
    .getByLabel(copy.summary.firstChallengeLabel)
    .fill(copy.goals.secondChallenge);
  await page.getByLabel(copy.summary.days.tuesday, { exact: true }).fill("120");

  await page.getByRole("button", { name: copy.summary.submitButton }).click();
  await expect(page).toHaveURL(new RegExp(`/${locale}/goals$`));

  await expect(page.getByText(copy.goals.firstOutcome)).toBeVisible();
  await expect(page.getByText(copy.goals.secondOutcome)).toBeVisible();
  await expect(page.getByText(copy.goals.secondLongBaseline)).toBeVisible();
  await expect(page.getByText("120min")).toBeVisible();
  await expect(
    page.getByText(copy.dashboard.weeklyTotalAfterSecondGoal),
  ).toBeVisible();

  // Delete Goal #1 via AlertDialog and verify Goal #2 + shared Study Schedule remain
  await page
    .getByRole("button", {
      name: `${copy.dashboard.deleteTriggerButton} ${copy.goals.firstOutcome}`,
    })
    .click();

  const deleteDialog = page.getByRole("alertdialog");
  await expect(deleteDialog).toBeVisible();
  await expect(
    deleteDialog.getByText(copy.dashboard.deleteTitle),
  ).toBeVisible();
  await deleteDialog
    .getByRole("button", { name: copy.dashboard.deleteConfirmButton })
    .click();

  await expect(deleteDialog).toBeHidden();
  await expect(page.getByText(copy.goals.firstOutcome)).toHaveCount(0);
  await expect(page.getByText(copy.goals.secondOutcome)).toBeVisible();

  await page.reload();
  await expect(page.getByText(copy.goals.firstOutcome)).toHaveCount(0);
  await expect(page.getByText(copy.goals.secondOutcome)).toBeVisible();
  await expect(page.getByText(copy.goals.secondLongBaseline)).toBeVisible();
  await expect(page.getByText("120min")).toBeVisible();
  await expect(
    page.getByText(copy.dashboard.weeklyTotalAfterSecondGoal),
  ).toBeVisible();

  // Downgrade subscription -> verify read-only mode on /goals & /goals/new gate
  await downgradeSubscriptionToCanceled(userId);
  await page.reload();

  await expect(page.getByText(copy.goals.secondOutcome)).toBeVisible();
  await expect(
    page.getByText(copy.dashboard.readOnlyBadge, { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(copy.dashboard.cardReadOnlyLabel, { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(copy.dashboard.upgradeBannerTitle)).toBeVisible();
  await expect(
    page.getByRole("button", { name: copy.dashboard.upgradeBannerCta }),
  ).toHaveAttribute("href", `/${locale}/billing`);
  await expect(
    page.getByRole("button", { name: copy.dashboard.cardUpgradeCta }),
  ).toHaveAttribute("href", `/${locale}/billing`);
  await expect(
    page.getByRole("button", { name: copy.dashboard.newGoalCta }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", {
      name: new RegExp(`^${copy.dashboard.editTriggerButton}`),
    }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", {
      name: new RegExp(`^${copy.dashboard.deleteTriggerButton}`),
    }),
  ).toHaveCount(0);

  await assertNoOverflowDesktopAndMobile(page);

  await page.goto(`/${locale}/goals/new`);
  await expect(page.getByText(copy.gate.title)).toBeVisible();
  await expect(
    page.getByRole("button", { name: copy.gate.upgradeCta }),
  ).toHaveAttribute("href", `/${locale}/billing`);
  await expect(page.locator("#goal-outcome")).toHaveCount(0);

  return { userEmail: email, firstGoalOutcome: copy.goals.secondOutcome };
}

test.describe("Stage 01 Learning Goal Diagnostic & Dashboard E2E", () => {
  const createdEmails: string[] = [];

  test.afterAll(async () => {
    await cleanupUsersByEmail(createdEmails);
  });

  test("enforces unauthenticated redirect and non-Pro subscription gate in en and pt-BR", async ({
    page,
  }) => {
    await page.goto("/en/goals");
    await expect(page).toHaveURL(/\/en\/sign-in\?callbackUrl=%2Fen%2Fgoals/);

    await page.goto("/pt-BR/goals");
    await expect(page).toHaveURL(
      /\/pt-BR\/sign-in\?callbackUrl=%2Fpt-BR%2Fgoals/,
    );

    await page.goto("/en/goals/new");
    await expect(page).toHaveURL(
      /\/en\/sign-in\?callbackUrl=%2Fen%2Fgoals%2Fnew/,
    );

    await page.goto("/pt-BR/goals/new");
    await expect(page).toHaveURL(
      /\/pt-BR\/sign-in\?callbackUrl=%2Fpt-BR%2Fgoals%2Fnew/,
    );

    const email = `e2e-free-gate-${randomUUID()}@example.com`;
    createdEmails.push(email);

    await signUpAndVerifyUser(page, {
      locale: "en",
      name: "Free Gate User",
      email,
      password: "FreeGatePassword123!",
      callbackURL: "/en/goals/new",
    });

    await expect(page).toHaveURL(/\/en\/goals\/new$/);
    await expect(page.getByText(LOCALE_COPY.en.gate.badge)).toBeVisible();
    await expect(page.getByText(LOCALE_COPY.en.gate.title)).toBeVisible();
    await expect(
      page.getByRole("button", { name: LOCALE_COPY.en.gate.upgradeCta }),
    ).toHaveAttribute("href", "/en/billing");
    await expect(page.locator("#goal-outcome")).toHaveCount(0);
    await expect(page.locator("#diagnostic-coach-input")).toHaveCount(0);
    await assertNoOverflowDesktopAndMobile(page);

    const enDiagnosticRes = await page.request.post("/api/diagnostic", {
      data: {
        messages: [{ role: "user", content: "I want to learn photography." }],
        locale: "en",
      },
    });
    expect(enDiagnosticRes.status()).toBe(403);
    expect(await enDiagnosticRes.json()).toEqual({
      ok: false,
      errorCode: "FORBIDDEN",
    });

    await page.goto("/pt-BR/goals/new");
    await expect(page.getByText(LOCALE_COPY["pt-BR"].gate.badge)).toBeVisible();
    await expect(page.getByText(LOCALE_COPY["pt-BR"].gate.title)).toBeVisible();
    await expect(
      page.getByRole("button", { name: LOCALE_COPY["pt-BR"].gate.upgradeCta }),
    ).toHaveAttribute("href", "/pt-BR/billing");
    await expect(page.locator("#goal-outcome")).toHaveCount(0);
    await expect(page.locator("#diagnostic-coach-input")).toHaveCount(0);
    await assertNoOverflowDesktopAndMobile(page);

    const ptDiagnosticRes = await page.request.post("/api/diagnostic", {
      data: {
        messages: [{ role: "user", content: "Quero aprender fotografia." }],
        locale: "pt-BR",
      },
    });
    expect(ptDiagnosticRes.status()).toBe(403);
    expect(await ptDiagnosticRes.json()).toEqual({
      ok: false,
      errorCode: "FORBIDDEN",
    });
  });

  test("pt-BR: completes AI-assisted diagnostic, feasibility warning, edit, shared schedule reuse, AI fallback, delete, and read-only downgrade", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      locale: LOCALE_COPY["pt-BR"].browserLocale,
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    try {
      await runFullSubscriberJourney(page, "pt-BR", createdEmails);
    } finally {
      await context.close();
    }
  });

  test("en: completes AI-assisted diagnostic, feasibility warning, edit, shared schedule reuse, AI fallback, delete, and read-only downgrade", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      locale: LOCALE_COPY.en.browserLocale,
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    try {
      await runFullSubscriberJourney(page, "en", createdEmails);
    } finally {
      await context.close();
    }
  });

  test("isolates Learning Goals and Study Schedules across different Pro users", async ({
    browser,
  }) => {
    const userAEmail = `e2e-iso-a-${randomUUID()}@example.com`;
    const userBEmail = `e2e-iso-b-${randomUUID()}@example.com`;
    createdEmails.push(userAEmail, userBEmail);

    const contextA = await browser.newContext({
      locale: "en-US",
      viewport: { width: 1440, height: 900 },
    });
    const pageA = await contextA.newPage();
    const isolatedOutcome = `Private User A Goal ${randomUUID().slice(0, 8)}`;

    try {
      const userAId = await signUpAndVerifyUser(pageA, {
        locale: "en",
        name: "User Alpha",
        email: userAEmail,
        password: "IsolationUserA123!",
        callbackURL: "/en/dashboard",
      });
      await seedActiveProSubscription(userAId);

      await pageA.goto("/en/goals/new");
      await pageA
        .getByLabel(LOCALE_COPY.en.summary.outcomeLabel)
        .fill(isolatedOutcome);
      await pageA
        .getByLabel(LOCALE_COPY.en.summary.targetDateLabel)
        .fill(addDaysIso(90));
      await pageA
        .getByLabel(LOCALE_COPY.en.summary.successCriterionLabel)
        .fill("Complete 5 private milestones");
      await pageA
        .getByLabel(LOCALE_COPY.en.summary.firstChallengeLabel)
        .fill("Finish private module 1");
      await pageA
        .getByLabel(LOCALE_COPY.en.summary.days.monday, { exact: true })
        .fill("60");
      await pageA
        .getByLabel(LOCALE_COPY.en.summary.timezoneLabel)
        .fill("Asia/Tokyo");
      await pageA
        .getByRole("button", { name: LOCALE_COPY.en.summary.submitButton })
        .click();

      await expect(pageA).toHaveURL(/\/en\/goals$/);
      await expect(pageA.getByText(isolatedOutcome)).toBeVisible();
    } finally {
      await contextA.close();
    }

    const contextB = await browser.newContext({
      locale: "en-US",
      viewport: { width: 1440, height: 900 },
    });
    const pageB = await contextB.newPage();

    try {
      const userBId = await signUpAndVerifyUser(pageB, {
        locale: "en",
        name: "User Beta",
        email: userBEmail,
        password: "IsolationUserB123!",
        callbackURL: "/en/goals",
      });
      await seedActiveProSubscription(userBId);
      await pageB.goto("/en/goals");

      await expect(
        pageB.getByText(LOCALE_COPY.en.dashboard.emptyTitle),
      ).toBeVisible();
      await expect(
        pageB.getByText(LOCALE_COPY.en.dashboard.scheduleEmptyTitle),
      ).toBeVisible();
      await expect(pageB.getByText(isolatedOutcome)).toHaveCount(0);
      await expect(pageB.getByText("Asia/Tokyo")).toHaveCount(0);
    } finally {
      await contextB.close();
    }
  });

  test("mobile 390x844: validates Coach/Summary tabs, card stacking, badge containment, and Edit dialog without horizontal overflow", async ({
    browser,
  }) => {
    const copy = LOCALE_COPY.en;
    const email = `e2e-mobile-goals-${randomUUID()}@example.com`;
    createdEmails.push(email);

    const context = await browser.newContext({
      locale: copy.browserLocale,
      viewport: { width: 390, height: 844 },
    });
    const page = await context.newPage();

    try {
      const userId = await signUpAndVerifyUser(page, {
        locale: "en",
        name: "Mobile Learner",
        email,
        password: "MobileGoalsPassword123!",
        callbackURL: "/en/goals",
      });
      await seedActiveProSubscription(userId);

      const feasibleTargetDate = addDaysIso(90);
      const longTimezone = "America/Argentina/Buenos_Aires";

      await page.route("**/api/diagnostic", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            ok: true,
            reply: copy.coach.coachReply,
            draftUpdates: {
              outcome: copy.goals.firstOutcome,
              targetDate: feasibleTargetDate,
              currentLevel: copy.goals.firstCurrentLevel,
              successCriterion: copy.goals.firstCriterion,
              targetValue: copy.goals.firstTargetValue,
              baselineValue: "",
              baselineStatus: "pending",
              firstChallenge: copy.goals.firstChallenge,
            },
            feasibilityNote: copy.coach.coachFeasibilityNote,
            readyToConfirm: true,
            meta: {
              provider: "openai",
              model: "gpt-4o-mini",
              durationMs: 110,
            },
          }),
        });
      });

      await page.goto("/en/goals/new");
      await expect(page).toHaveURL(/\/en\/goals\/new$/);

      const coachButton = page.getByRole("button", {
        name: new RegExp(`^${copy.workspace.coachTab}$`),
      });
      const summaryButton = page.getByRole("button", {
        name: new RegExp(`^${copy.workspace.summaryTab}`),
      });
      await expect(coachButton).toBeVisible();
      await expect(summaryButton).toBeVisible();
      await expect(coachButton).toHaveAttribute("aria-pressed", "true");
      await expect(summaryButton).toHaveAttribute("aria-pressed", "false");
      await expect(page.locator("#goal-outcome")).toBeHidden();

      // Send stubbed Coach turn on mobile
      await page.getByLabel(copy.coach.inputLabel).fill(copy.coach.userPrompt);
      await page.getByRole("button", { name: copy.coach.sendButton }).click();

      await expect(page.getByText(copy.coach.userPrompt)).toBeVisible();
      await expect(page.getByText(copy.coach.coachReply)).toBeVisible();
      await expect(
        summaryButton.getByText(copy.workspace.updatedBadge),
      ).toBeVisible();

      const coachCard = page
        .locator('[data-slot="card"]', { hasText: copy.coach.coachReply })
        .first();
      await assertNoHorizontalOverflow(page);
      await assertElementNoHorizontalOverflow(coachCard, 390);

      // Switch to Summary view -> verify Coach updates reflected in form
      await summaryButton.click();
      await expect(summaryButton).toHaveAttribute("aria-pressed", "true");
      await expect(coachButton).toHaveAttribute("aria-pressed", "false");
      await expect(page.getByLabel(copy.summary.outcomeLabel)).toHaveValue(
        copy.goals.firstOutcome,
      );
      await expect(page.getByLabel(copy.summary.targetDateLabel)).toHaveValue(
        feasibleTargetDate,
      );
      await expect(
        page.getByLabel(copy.summary.successCriterionLabel),
      ).toHaveValue(copy.goals.firstCriterion);
      await expect(
        page.getByLabel(copy.summary.firstChallengeLabel),
      ).toHaveValue(copy.goals.firstChallenge);

      const summaryCard = page
        .locator('[data-slot="card"]', {
          hasText: copy.summary.outcomeLabel,
        })
        .first();
      await assertNoHorizontalOverflow(page);
      await assertElementNoHorizontalOverflow(summaryCard, 390);

      // Switch back to Coach view -> verify chat transcript is preserved
      await coachButton.click();
      await expect(coachButton).toHaveAttribute("aria-pressed", "true");
      await expect(summaryButton).toHaveAttribute("aria-pressed", "false");
      await expect(page.getByText(copy.coach.userPrompt)).toBeVisible();
      await expect(page.getByText(copy.coach.coachReply)).toBeVisible();
      await assertNoHorizontalOverflow(page);

      // Switch back to Summary view, add long baseline + 120min + long timezone, and save
      await summaryButton.click();
      await page
        .getByLabel(copy.summary.baselineValueLabel)
        .fill(copy.goals.secondLongBaseline);
      await page
        .getByLabel(copy.summary.days.monday, { exact: true })
        .fill("120");
      await page
        .getByLabel(copy.summary.days.tuesday, { exact: true })
        .fill("30");
      await page
        .getByLabel(copy.summary.days.wednesday, { exact: true })
        .fill("30");
      await page
        .getByLabel(copy.summary.days.thursday, { exact: true })
        .fill("30");
      await page
        .getByLabel(copy.summary.days.friday, { exact: true })
        .fill("30");
      await page
        .getByLabel(copy.summary.days.saturday, { exact: true })
        .fill("45");
      await page
        .getByLabel(copy.summary.days.sunday, { exact: true })
        .fill("15");
      await page.getByLabel(copy.summary.timezoneLabel).fill(longTimezone);
      await assertNoHorizontalOverflow(page);

      await page
        .getByRole("button", { name: copy.summary.submitButton })
        .click();
      await expect(page).toHaveURL(/\/en\/goals$/);
      await page.reload();

      // Verify /goals mobile stacking, zero overflow, and badge containment
      const scheduleCard = page
        .locator('[data-slot="card"]', {
          hasText: copy.dashboard.scheduleCardTitle,
        })
        .first();
      const goalCard = page
        .locator('[data-slot="card"]', { hasText: copy.goals.firstOutcome })
        .first();

      await expect(scheduleCard).toBeVisible();
      await expect(goalCard).toBeVisible();

      const [scheduleBox, goalBox] = await Promise.all([
        scheduleCard.boundingBox(),
        goalCard.boundingBox(),
      ]);
      expect(scheduleBox).not.toBeNull();
      expect(goalBox).not.toBeNull();
      if (scheduleBox && goalBox) {
        expect(scheduleBox.y).toBeLessThan(goalBox.y);
        expect(scheduleBox.y + scheduleBox.height).toBeLessThanOrEqual(
          goalBox.y + 1,
        );
      }

      await assertNoHorizontalOverflow(page);
      await assertElementNoHorizontalOverflow(scheduleCard, 390);
      await assertElementNoHorizontalOverflow(goalCard, 390);

      await assertChildContainedInCard(
        scheduleCard.getByText("120min").first(),
        scheduleCard,
      );
      await assertChildContainedInCard(
        scheduleCard.getByText(longTimezone, { exact: true }),
        scheduleCard,
      );
      await assertChildContainedInCard(
        goalCard.getByText(copy.goals.secondLongBaseline, { exact: true }),
        goalCard,
      );

      // Open EditLearningGoalDialog on 390x844 and verify zero overflow + visible action buttons
      await page
        .getByRole("button", {
          name: `${copy.dashboard.editTriggerButton} ${copy.goals.firstOutcome}`,
        })
        .click();

      const editDialog = page.getByRole("dialog", {
        name: copy.dashboard.editDialogTitle,
      });
      await assertElementNoHorizontalOverflow(editDialog, 390);
      await assertNoHorizontalOverflow(page);

      const cancelButton = editDialog.getByRole("button", {
        name: copy.dashboard.editCancelButton,
      });
      const saveButton = editDialog.getByRole("button", {
        name: copy.dashboard.editSaveButton,
      });
      await cancelButton.scrollIntoViewIfNeeded();
      await expect(cancelButton).toBeVisible();
      await saveButton.scrollIntoViewIfNeeded();
      await expect(saveButton).toBeVisible();

      const [cancelBox, saveBox] = await Promise.all([
        cancelButton.boundingBox(),
        saveButton.boundingBox(),
      ]);
      expect(cancelBox).not.toBeNull();
      expect(saveBox).not.toBeNull();
      if (cancelBox && saveBox) {
        expect(cancelBox.x).toBeGreaterThanOrEqual(0);
        expect(cancelBox.x + cancelBox.width).toBeLessThanOrEqual(391);
        expect(saveBox.x).toBeGreaterThanOrEqual(0);
        expect(saveBox.x + saveBox.width).toBeLessThanOrEqual(391);
      }
    } finally {
      await context.close();
    }
  });

  test("captures, displays, edits, and clears optional Diagnostic brief across creation, /goals card, and Edit dialog", async ({
    browser,
  }) => {
    const copy = LOCALE_COPY.en;
    const email = `e2e-brief-goals-${randomUUID()}@example.com`;
    createdEmails.push(email);

    const context = await browser.newContext({
      locale: copy.browserLocale,
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();

    try {
      const userId = await signUpAndVerifyUser(page, {
        locale: "en",
        name: "Brief Learner",
        email,
        password: "BriefGoalsPassword123!",
        callbackURL: "/en/goals/new",
      });
      await seedActiveProSubscription(userId);

      const feasibleTargetDate = addDaysIso(90);

      await page.route("**/api/diagnostic", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            ok: true,
            reply: "I captured your goal and Diagnostic brief.",
            draftUpdates: {
              outcome: "Ship reliable TypeScript integration tests",
              targetDate: feasibleTargetDate,
              successCriterion: "10 deterministic integration suites passing",
              firstChallenge: "Write the first database transaction test",
              diagnosticContext: {
                toolsOrStack: ["TypeScript", "Vitest"],
                blockers: ["Mocking database locks"],
                studyPreferences: ["Hands-on drills"],
                constraints: ["Weeknights only"],
                notes: "Keep feedback loops under 30 minutes",
              },
            },
            readyToConfirm: true,
            meta: {
              provider: "openai",
              model: "gpt-4o-mini",
              durationMs: 105,
            },
          }),
        });
      });

      await page.goto("/en/goals/new");
      await expect(page).toHaveURL(/\/en\/goals\/new$/);

      await page
        .getByLabel(copy.coach.inputLabel)
        .fill("I use TypeScript and Vitest on weeknights.");
      await page.getByRole("button", { name: copy.coach.sendButton }).click();
      await expect(
        page.getByText("I captured your goal and Diagnostic brief."),
      ).toBeVisible();

      // Expand Diagnostic brief in GoalSummaryCard, verify & refine values
      await page.getByRole("button", { name: /Diagnostic brief/i }).click();
      const toolsInput = page.getByLabel("Tools or stack");
      await expect(toolsInput).toHaveValue("TypeScript, Vitest");
      await toolsInput.fill("TypeScript, Vitest, Playwright");
      await page
        .getByLabel("Additional notes")
        .fill("Prefer role-based queries and real Postgres");

      await page
        .getByLabel(copy.summary.days.monday, { exact: true })
        .fill("45");
      await page.getByLabel(copy.summary.timezoneLabel).fill(copy.timezone);

      await page
        .getByRole("button", { name: copy.summary.submitButton })
        .click();
      await expect(page).toHaveURL(/\/en\/goals$/);

      // Verify chips & notes render on LearningGoalCard and persist across reload
      await expect(page.getByText("Diagnostic brief")).toBeVisible();
      await expect(page.getByText("Playwright", { exact: true })).toBeVisible();
      await expect(
        page.getByText("Mocking database locks", { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByText("Prefer role-based queries and real Postgres"),
      ).toBeVisible();

      await assertNoOverflowDesktopAndMobile(page);
      await page.reload();
      await expect(page.getByText("Playwright", { exact: true })).toBeVisible();

      // Edit Diagnostic brief in EditLearningGoalDialog and verify update persists
      await page
        .getByRole("button", {
          name: `${copy.dashboard.editTriggerButton} Ship reliable TypeScript integration tests`,
        })
        .click();

      const editDialog = page.getByRole("dialog", {
        name: copy.dashboard.editDialogTitle,
      });
      await expect(editDialog).toBeVisible();
      await editDialog
        .getByRole("button", { name: /Diagnostic brief/i })
        .click();
      await editDialog.getByLabel("Tools or stack").fill("TypeScript, Drizzle");
      await editDialog
        .getByLabel("Additional notes")
        .fill("Updated brief note");
      await editDialog
        .getByRole("button", { name: copy.dashboard.editSaveButton })
        .click();

      await expect(editDialog).toBeHidden();
      await expect(page.getByText("Drizzle", { exact: true })).toBeVisible();
      await expect(page.getByText("Updated brief note")).toBeVisible();
      await expect(page.getByText("Playwright", { exact: true })).toHaveCount(
        0,
      );

      // Clear Diagnostic brief in EditLearningGoalDialog and verify brief disappears
      await page
        .getByRole("button", {
          name: `${copy.dashboard.editTriggerButton} Ship reliable TypeScript integration tests`,
        })
        .click();
      await editDialog
        .getByRole("button", { name: /Diagnostic brief/i })
        .click();
      await editDialog.getByRole("button", { name: "Clear brief" }).click();
      await editDialog
        .getByRole("button", { name: copy.dashboard.editSaveButton })
        .click();

      await expect(editDialog).toBeHidden();
      await expect(page.getByText("Diagnostic brief")).toHaveCount(0);
      await page.reload();
      await expect(page.getByText("Diagnostic brief")).toHaveCount(0);
    } finally {
      await context.close();
    }
  });
});
