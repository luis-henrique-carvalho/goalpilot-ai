import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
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
import {
  assertDarkModeToggle,
  assertResponsiveViewports,
  createE2eDb,
} from "./helpers/e2e-harness";

type SupportedLocale = "en" | "pt-BR";

interface LocaleCopy {
  browserLocale: string;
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
  today: {
    createFirstGoal: string;
    yourGoalsOne: string;
  };
  unified: {
    pageTitle: string;
    scheduleButton: string;
    newGoalButton: string;
    drawerTitle: string;
    drawerNoSchedule: string;
    emptyTitle: string;
    upgradeBannerTitle: string;
    upgradeBannerCta: string;
  };
  wizard: {
    title: string;
    step1Overline: string;
    step2Overline: string;
    step3Overline: string;
    outcomeLabel: string;
    levelPracticing: string;
    levelIntermediate: string;
    step1Next: string;
    days: {
      monday: string;
      tuesday: string;
      saturday: string;
    };
    minutes30: string;
    minutes60: string;
    horizon2Months: string;
    customDateOption: string;
    customDateLabel: string;
    sharedScheduleHint: string;
    step2Next: string;
    criterionLabel: string;
    suggestWithAi: string;
    submitCta: string;
  };
  editDialog: {
    triggerButton: string;
    title: string;
    targetDateLabel: string;
    saveButton: string;
  };
  deleteDialog: {
    triggerButton: string;
    title: string;
    confirmButton: string;
  };
  goals: {
    firstOutcome: string;
    firstCriterion: string;
    secondOutcome: string;
    secondCriterion: string;
  };
}

const LOCALE_COPY: Record<SupportedLocale, LocaleCopy> = {
  en: {
    browserLocale: "en-US",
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
    today: {
      createFirstGoal: "Create first goal",
      yourGoalsOne: "Your goals (1)",
    },
    unified: {
      pageTitle: "Goals & Roadmaps.",
      scheduleButton: "Schedule",
      newGoalButton: "New goal",
      drawerTitle: "Weekly time",
      drawerNoSchedule: "No Study Schedule configured yet.",
      emptyTitle: "No Learning Goals yet",
      upgradeBannerTitle: "Pro Subscription required to create or edit goals",
      upgradeBannerCta: "View plans in Billing",
    },
    wizard: {
      title: "Define goal.",
      step1Overline: "— NEW GOAL · STEP 1 OF 3",
      step2Overline: "— NEW GOAL · STEP 2 OF 3",
      step3Overline: "— NEW GOAL · STEP 3 OF 3",
      outcomeLabel: "1. What do you want to be able to do?",
      levelPracticing: "Already practicing",
      levelIntermediate: "Intermediate",
      step1Next: "Continue to schedule",
      days: {
        monday: "Mon",
        tuesday: "Tue",
        saturday: "Sat",
      },
      minutes30: "30 min",
      minutes60: "60 min",
      horizon2Months: "2 months",
      customDateOption: "Custom date",
      customDateLabel: "Target calendar date",
      sharedScheduleHint:
        "Pre-filled from your shared Study Schedule. Saving updates all goals.",
      step2Next: "Define final proof",
      criterionLabel: "How will you prove you reached this goal?",
      suggestWithAi: "Suggest with AI",
      submitCta: "Generate roadmap preview",
    },
    editDialog: {
      triggerButton: "Edit",
      title: "Edit Learning Goal",
      targetDateLabel: "Target date",
      saveButton: "Save changes",
    },
    deleteDialog: {
      triggerButton: "Delete",
      title: "Delete Learning Goal?",
      confirmButton: "Delete goal",
    },
    goals: {
      firstOutcome: "Build a 10-portrait natural light photography portfolio",
      firstCriterion: "10 portraits reviewed against lighting rubric",
      secondOutcome: "Lead a technical interview in English",
      secondCriterion:
        "Complete a 20-minute mock interview with 3 unassisted follow-up questions",
    },
  },
  "pt-BR": {
    browserLocale: "pt-BR",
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
    today: {
      createFirstGoal: "Criar primeira meta",
      yourGoalsOne: "Suas metas (1)",
    },
    unified: {
      pageTitle: "Metas e Roteiros.",
      scheduleButton: "Agenda",
      newGoalButton: "Nova meta",
      drawerTitle: "Tempo semanal",
      drawerNoSchedule: "Nenhuma Agenda de estudos configurada ainda.",
      emptyTitle: "Nenhuma Meta de aprendizagem ainda",
      upgradeBannerTitle:
        "Assinatura Pro necessária para criar ou editar metas",
      upgradeBannerCta: "Ver planos em Assinatura",
    },
    wizard: {
      title: "Definir meta.",
      step1Overline: "— NOVA META · PASSO 1 DE 3",
      step2Overline: "— NOVA META · PASSO 2 DE 3",
      step3Overline: "— NOVA META · PASSO 3 DE 3",
      outcomeLabel: "1. O que você quer ser capaz de fazer?",
      levelPracticing: "Já pratico",
      levelIntermediate: "Intermediário",
      step1Next: "Continuar para rotina",
      days: {
        monday: "Seg",
        tuesday: "Ter",
        saturday: "Sáb",
      },
      minutes30: "30 min",
      minutes60: "60 min",
      horizon2Months: "2 meses",
      customDateOption: "Data específica",
      customDateLabel: "Data-alvo no calendário",
      sharedScheduleHint:
        "Preenchido com sua Agenda de estudos compartilhada. Salvar atualiza todas as metas.",
      step2Next: "Definir prova final",
      criterionLabel: "Como você vai provar que alcançou a meta?",
      suggestWithAi: "Sugerir com IA",
      submitCta: "Gerar prévia do roteiro",
    },
    editDialog: {
      triggerButton: "Editar",
      title: "Editar Meta de aprendizagem",
      targetDateLabel: "Data-alvo",
      saveButton: "Salvar alterações",
    },
    deleteDialog: {
      triggerButton: "Excluir",
      title: "Excluir Meta de aprendizagem?",
      confirmButton: "Excluir meta",
    },
    goals: {
      firstOutcome: "Montar portfólio com 10 retratos em luz natural",
      firstCriterion: "10 retratos avaliados com rubrica de iluminação",
      secondOutcome: "Conduzir entrevista técnica em inglês",
      secondCriterion:
        "Entrevista simulada de 20 minutos com 3 perguntas sem apoio",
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

async function runWizardAndUnifiedGoalsJourney(
  page: Page,
  locale: SupportedLocale,
  createdEmails: string[],
): Promise<void> {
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

  // Launch 3-step wizard from Hoje./Today. CTA -> /<locale>/goals?new=1
  await page.getByRole("button", { name: copy.today.createFirstGoal }).click();
  await expect(page).toHaveURL(new RegExp(`/${locale}/goals\\?new=1$`));

  // Step 1: Outcome & starting level
  await expect(page.getByText(copy.wizard.step1Overline)).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 1, name: copy.wizard.title }),
  ).toBeVisible();
  await page.getByLabel(copy.wizard.outcomeLabel).fill(copy.goals.firstOutcome);
  await page
    .getByRole("button", { name: new RegExp(copy.wizard.levelIntermediate) })
    .click();
  await assertResponsiveViewports(page);
  await page.getByRole("button", { name: copy.wizard.step1Next }).click();

  // Step 2: Days of week, session duration & horizon (default Tue/Thu/Sat @ 45m -> toggle Mon @ 60m)
  await expect(page.getByText(copy.wizard.step2Overline)).toBeVisible();
  await page
    .getByRole("button", { name: copy.wizard.days.monday, exact: true })
    .click();
  await page
    .getByRole("button", { name: copy.wizard.minutes60, exact: true })
    .click();
  await page
    .getByRole("button", { name: copy.wizard.horizon2Months, exact: true })
    .click();
  await assertResponsiveViewports(page);
  await page.getByRole("button", { name: copy.wizard.step2Next }).click();

  // Step 3: Final proof with AI suggestion helper -> customize criterion -> submit
  await expect(page.getByText(copy.wizard.step3Overline)).toBeVisible();
  await page.getByRole("button", { name: copy.wizard.suggestWithAi }).click();
  await expect(page.getByLabel(copy.wizard.criterionLabel)).not.toHaveValue("");
  await page
    .getByLabel(copy.wizard.criterionLabel)
    .fill(copy.goals.firstCriterion);
  await page.getByRole("button", { name: copy.wizard.submitCta }).click();

  await expect(page).toHaveURL(new RegExp(`/${locale}/goals\\?goalId=`));
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: `${copy.goals.firstOutcome}.`,
    }),
  ).toBeVisible();
  await assertDarkModeToggle(page, locale);
  await assertResponsiveViewports(page);

  // Open shared Agenda / Schedule drawer and verify weekly allocation + Goal #1
  await page.getByRole("button", { name: copy.unified.scheduleButton }).click();
  const drawer = page.getByRole("dialog", { name: copy.unified.drawerTitle });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText(copy.unified.drawerTitle)).toBeVisible();
  await expect(drawer.getByText("240 min")).toBeVisible();
  await expect(drawer.getByText(copy.goals.firstOutcome)).toBeVisible();
  await drawer.getByRole("button", { name: /Close|Fechar/i }).click();
  await expect(drawer).toBeHidden();

  // Create Goal #2 via "+ New goal" / "+ Nova meta" inline wizard with shared schedule pre-filled
  const customDate = addDaysIso(120);
  await page.getByRole("button", { name: copy.unified.newGoalButton }).click();
  await expect(page.getByText(copy.wizard.step1Overline)).toBeVisible();
  await page
    .getByLabel(copy.wizard.outcomeLabel)
    .fill(copy.goals.secondOutcome);
  await page.getByRole("button", { name: copy.wizard.step1Next }).click();

  await expect(page.getByText(copy.wizard.step2Overline)).toBeVisible();
  await expect(page.getByText(copy.wizard.sharedScheduleHint)).toBeVisible();
  await page
    .getByRole("button", { name: copy.wizard.minutes30, exact: true })
    .click();
  await page
    .getByRole("button", { name: copy.wizard.customDateOption })
    .click();
  await page.getByLabel(copy.wizard.customDateLabel).fill(customDate);
  await page.getByRole("button", { name: copy.wizard.step2Next }).click();

  await expect(page.getByText(copy.wizard.step3Overline)).toBeVisible();
  await page
    .getByLabel(copy.wizard.criterionLabel)
    .fill(copy.goals.secondCriterion);
  await page.getByRole("button", { name: copy.wizard.submitCta }).click();

  await expect(page).toHaveURL(new RegExp(`/${locale}/goals\\?goalId=`));
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: `${copy.goals.secondOutcome}.`,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("tab", { name: new RegExp(copy.goals.firstOutcome) }),
  ).toBeVisible();
  await expect(
    page.getByRole("tab", { name: new RegExp(copy.goals.secondOutcome) }),
  ).toBeVisible();

  // Open shared Agenda drawer, edit Goal #1 target date & Monday minutes, then delete Goal #1
  const updatedTargetDate = addDaysIso(150);
  await page.getByRole("button", { name: copy.unified.scheduleButton }).click();
  await expect(drawer).toBeVisible();
  await drawer
    .getByRole("button", {
      name: `${copy.editDialog.triggerButton} ${copy.goals.firstOutcome}`,
    })
    .click();

  const editDialog = page.getByRole("dialog", { name: copy.editDialog.title });
  await expect(editDialog).toBeVisible();
  await editDialog
    .getByLabel(copy.editDialog.targetDateLabel)
    .fill(updatedTargetDate);
  await editDialog
    .getByLabel(copy.wizard.days.monday, { exact: true })
    .fill("90");
  await editDialog
    .getByRole("button", { name: copy.editDialog.saveButton })
    .click();
  await expect(editDialog).toBeHidden();
  await expect(
    drawer.getByText(
      new RegExp(formatExpectedCalendarDate(updatedTargetDate, locale)),
    ),
  ).toBeVisible();

  await drawer
    .getByRole("button", {
      name: `${copy.deleteDialog.triggerButton} ${copy.goals.firstOutcome}`,
    })
    .click();
  const deleteDialog = page.getByRole("alertdialog");
  await expect(deleteDialog).toBeVisible();
  await expect(deleteDialog.getByText(copy.deleteDialog.title)).toBeVisible();
  await deleteDialog
    .getByRole("button", { name: copy.deleteDialog.confirmButton })
    .click();
  await expect(deleteDialog).toBeHidden();
  await expect(drawer.getByText(copy.goals.firstOutcome)).toHaveCount(0);
  await expect(drawer.getByText(copy.goals.secondOutcome)).toBeVisible();
  await drawer.getByRole("button", { name: /Close|Fechar/i }).click();
  await expect(drawer).toBeHidden();

  // Verify /dashboard reflects Goal #2 and shared weekly hours
  await page.goto(`/${locale}/dashboard`);
  await expect(page.getByText(copy.today.yourGoalsOne)).toBeVisible();
  await expect(page.getByText(copy.goals.secondOutcome).first()).toBeVisible();
  await assertDarkModeToggle(page, locale);
  await assertResponsiveViewports(page);

  // Downgrade subscription -> verify read-only preservation on /goals and Pro gate on /goals/new
  await downgradeSubscriptionToCanceled(userId);
  await page.goto(`/${locale}/goals`);

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: `${copy.goals.secondOutcome}.`,
    }),
  ).toBeVisible();
  await expect(page.getByText(copy.unified.upgradeBannerTitle)).toBeVisible();
  await expect(
    page.getByRole("button", { name: copy.unified.upgradeBannerCta }),
  ).toHaveAttribute("href", `/${locale}/billing`);
  await expect(
    page.getByRole("button", { name: copy.unified.newGoalButton }),
  ).toHaveCount(0);

  await page.getByRole("button", { name: copy.unified.scheduleButton }).click();
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText(copy.goals.secondOutcome)).toBeVisible();
  await expect(
    drawer.getByRole("button", {
      name: new RegExp(`^${copy.editDialog.triggerButton}`),
    }),
  ).toHaveCount(0);
  await expect(
    drawer.getByRole("button", {
      name: new RegExp(`^${copy.deleteDialog.triggerButton}`),
    }),
  ).toHaveCount(0);
  await drawer.getByRole("button", { name: /Close|Fechar/i }).click();
  await expect(drawer).toBeHidden();
  await assertResponsiveViewports(page);

  await page.goto(`/${locale}/goals/new`);
  await expect(page.getByText(copy.gate.title)).toBeVisible();
  await expect(
    page.getByRole("button", { name: copy.gate.upgradeCta }),
  ).toHaveAttribute("href", `/${locale}/billing`);
}

test.describe("GoalPilot v3 Consolidated /goals, 3-Step Wizard, Agenda Drawer & Auth/Pro Boundaries", () => {
  const createdEmails: string[] = [];

  test.afterAll(async () => {
    await cleanupUsersByEmail(createdEmails);
  });

  test("enforces unauthenticated redirect, non-Pro gate, and Pro /goals/new redirect in en and pt-BR", async ({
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

    const userId = await signUpAndVerifyUser(page, {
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
    await expect(page.locator("#wizard-outcome")).toHaveCount(0);
    await assertResponsiveViewports(page);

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
    await assertResponsiveViewports(page);

    // Upgrade to Pro -> /goals/new redirects into unified /goals?new=1 wizard
    await seedActiveProSubscription(userId);
    await page.goto("/pt-BR/goals/new");
    await expect(page).toHaveURL(/\/pt-BR\/goals\?new=1$/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: LOCALE_COPY["pt-BR"].wizard.title,
      }),
    ).toBeVisible();

    await page.goto("/en/goals/new");
    await expect(page).toHaveURL(/\/en\/goals\?new=1$/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: LOCALE_COPY.en.wizard.title,
      }),
    ).toBeVisible();
  });

  test("pt-BR: 3-step wizard, consolidated /goals, shared Agenda drawer, edit/delete, and read-only downgrade", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      locale: LOCALE_COPY["pt-BR"].browserLocale,
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    try {
      await runWizardAndUnifiedGoalsJourney(page, "pt-BR", createdEmails);
    } finally {
      await context.close();
    }
  });

  test("en: 3-step wizard, consolidated /goals, shared Schedule drawer, edit/delete, and read-only downgrade", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      locale: LOCALE_COPY.en.browserLocale,
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    try {
      await runWizardAndUnifiedGoalsJourney(page, "en", createdEmails);
    } finally {
      await context.close();
    }
  });

  test("isolates Learning Goals and shared Study Schedules across different Pro users", async ({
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

      await pageA.goto("/en/goals?new=1");
      await pageA
        .getByLabel(LOCALE_COPY.en.wizard.outcomeLabel)
        .fill(isolatedOutcome);
      await pageA
        .getByRole("button", { name: LOCALE_COPY.en.wizard.step1Next })
        .click();
      await pageA
        .getByRole("button", { name: LOCALE_COPY.en.wizard.step2Next })
        .click();
      await pageA
        .getByLabel(LOCALE_COPY.en.wizard.criterionLabel)
        .fill("Complete 5 private milestones");
      await pageA
        .getByRole("button", { name: LOCALE_COPY.en.wizard.submitCta })
        .click();

      await expect(pageA).toHaveURL(/\/en\/goals\?goalId=/);
      await expect(
        pageA.getByRole("heading", { level: 1, name: `${isolatedOutcome}.` }),
      ).toBeVisible();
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
        pageB.getByText(LOCALE_COPY.en.unified.emptyTitle),
      ).toBeVisible();
      await expect(pageB.getByText(isolatedOutcome)).toHaveCount(0);

      await pageB
        .getByRole("button", { name: LOCALE_COPY.en.unified.scheduleButton })
        .click();
      await expect(
        pageB.getByText(LOCALE_COPY.en.unified.drawerNoSchedule),
      ).toBeVisible();
    } finally {
      await contextB.close();
    }
  });
});
