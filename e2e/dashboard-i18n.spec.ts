import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createEmailVerificationToken } from "better-auth/api";
import { eq } from "drizzle-orm";
import { user, verification } from "../src/db/schema";
import { assertNoHorizontalOverflow, createE2eDb } from "./helpers/e2e-harness";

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

test.describe("Dashboard Portuguese localization & layout", () => {
  test.use({ locale: "pt-BR" });

  const createdEmails: string[] = [];

  test.afterAll(async () => {
    if (createdEmails.length === 0) {
      return;
    }

    const dbCtx = createE2eDb();
    try {
      for (const email of createdEmails) {
        await dbCtx.db
          .delete(verification)
          .where(eq(verification.identifier, email));
        await dbCtx.db.delete(user).where(eq(user.email, email));
      }
    } finally {
      await dbCtx.cleanup();
    }
  });

  test("renders /pt-BR/dashboard overview and /pt-BR/goals empty state in Portuguese with zero untranslated strings and zero horizontal overflow", async ({
    page,
  }) => {
    const email = `e2e-pt-dash-${randomUUID()}@example.com`;
    const password = "PortugueseDashboard123!";
    createdEmails.push(email);

    await page.goto("/pt-BR/sign-up");
    await page.getByLabel("Nome completo").fill("Ada Lovelace");
    await page.getByLabel("E-mail", { exact: true }).fill(email);
    await page.getByLabel("Senha", { exact: true }).fill(password);
    await page.getByLabel("Confirmar senha", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Criar conta" }).click();

    await expect(page).toHaveURL(/\/pt-BR\/verify-email/);

    const secret = resolveBetterAuthSecret();
    const token = await createEmailVerificationToken(secret, email);
    await page.goto(
      `/api/auth/verify-email?token=${encodeURIComponent(token)}&callbackURL=${encodeURIComponent("/pt-BR/dashboard")}`,
    );

    await expect(page).toHaveURL(/\/pt-BR\/dashboard$/);

    await expect(
      page.getByText("Metas de aprendizagem", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Resumo rápido das suas Metas de aprendizagem ativas e Agenda de estudos compartilhada.",
      ),
    ).toBeVisible();
    await expect(page.getByText("Nenhuma meta ativa")).toBeVisible();
    await expect(
      page.getByText(
        "Defina sua Agenda de estudos semanal ao criar uma Meta de aprendizagem.",
      ),
    ).toBeVisible();

    const manageGoalsLink = page.getByRole("button", {
      name: "Gerenciar metas",
    });
    await expect(manageGoalsLink).toBeVisible();
    await expect(manageGoalsLink).toHaveAttribute("href", "/pt-BR/goals");
    await expect(
      page.getByRole("button", { name: "Fazer upgrade em Assinatura" }),
    ).toHaveAttribute("href", "/pt-BR/billing");
    await expect(page.getByText("Detalhes da sessão")).toBeVisible();
    await expect(page.getByText("Plano atual")).toBeVisible();

    await expect(page.getByText("Learning Goals")).toHaveCount(0);
    await expect(page.getByText("Study Schedule")).toHaveCount(0);
    await expect(page.getByText("No active goals")).toHaveCount(0);
    await expect(page.getByText("Manage goals")).toHaveCount(0);
    await expect(page.getByText("Upgrade in Billing")).toHaveCount(0);
    await expect(page.getByText("Session details")).toHaveCount(0);
    await expect(page.getByText("Current plan")).toHaveCount(0);

    await page.setViewportSize({ width: 1440, height: 900 });
    await assertNoHorizontalOverflow(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await assertNoHorizontalOverflow(page);

    await manageGoalsLink.click();
    await expect(page).toHaveURL(/\/pt-BR\/goals$/);

    await expect(
      page.getByRole("heading", { level: 1, name: "Metas de aprendizagem" }),
    ).toBeVisible();
    await expect(
      page.getByText("Assinatura Pro necessária para criar ou editar metas"),
    ).toBeVisible();
    await expect(
      page.getByText("Nenhuma Meta de aprendizagem ainda"),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Fazer upgrade para criar uma meta" }),
    ).toHaveAttribute("href", "/pt-BR/billing");
    await expect(page.getByText("Agenda de estudos").first()).toBeVisible();
    await expect(
      page.getByText("Nenhuma Agenda de estudos configurada"),
    ).toBeVisible();

    await expect(page.getByText("Learning Goals")).toHaveCount(0);
    await expect(page.getByText("Study Schedule")).toHaveCount(0);
    await expect(page.getByText("No Learning Goals yet")).toHaveCount(0);
    await expect(page.getByText("No Study Schedule configured")).toHaveCount(0);
    await expect(
      page.getByText("Pro Subscription required to create or edit goals"),
    ).toHaveCount(0);

    await page.setViewportSize({ width: 1440, height: 900 });
    await assertNoHorizontalOverflow(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await assertNoHorizontalOverflow(page);
  });
});
