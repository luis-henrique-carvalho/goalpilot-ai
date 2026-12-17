import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createEmailVerificationToken } from "better-auth/api";
import { eq } from "drizzle-orm";
import { user, verification } from "../src/db/schema";
import {
  assertDarkModeToggle,
  assertResponsiveViewports,
  createE2eDb,
} from "./helpers/e2e-harness";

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

test.describe("Dashboard Portuguese localization, consolidated sidebar & layout", () => {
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

  test("renders consolidated sidebar, /pt-BR/dashboard Hoje., and /pt-BR/goals in Portuguese with zero untranslated strings, dark mode toggle, and zero overflow across desktop & mobile", async ({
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

    // Consolidated sidebar: Hoje + Metas e Roteiros, footer Perfil / Assinatura, no Nova meta nav link
    const sidebar = page.locator('[data-slot="sidebar"]');
    await expect(sidebar.getByRole("link", { name: "Hoje" })).toHaveAttribute(
      "href",
      "/pt-BR/dashboard",
    );
    await expect(
      sidebar.getByRole("link", { name: "Metas e Roteiros" }),
    ).toHaveAttribute("href", "/pt-BR/goals");
    await expect(sidebar.getByRole("link", { name: "Perfil" })).toHaveAttribute(
      "href",
      "/pt-BR/profile",
    );
    await expect(
      sidebar.getByRole("link", { name: "Assinatura" }),
    ).toHaveAttribute("href", "/pt-BR/billing");
    await expect(sidebar.getByRole("link", { name: "Nova meta" })).toHaveCount(
      0,
    );

    // Today. (Hoje.) 8/4 Decision Poster assertions in Portuguese
    await expect(
      page.getByRole("heading", { level: 1, name: "Hoje." }),
    ).toBeVisible();
    await expect(page.getByText("— HOJE · PRÓXIMA AÇÃO")).toBeVisible();
    await expect(
      page.getByText(
        "Uma sessão de cada vez, alinhada ao seu tempo real da semana.",
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Ver agenda" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "Defina sua primeira meta para começar",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Ver planos em Assinatura" }),
    ).toHaveAttribute("href", "/pt-BR/billing");
    await expect(page.getByText("Suas metas (0)")).toBeVisible();
    await expect(
      page.getByText("Nenhuma meta de aprendizagem criada ainda."),
    ).toBeVisible();
    await expect(page.getByText("Plano atual")).toBeVisible();
    await expect(page.getByText("Sessão e conta")).toBeVisible();
    await expect(page.getByText("Verificado", { exact: true })).toBeVisible();

    // Zero untranslated English strings
    await expect(page.getByText("Today.")).toHaveCount(0);
    await expect(page.getByText("Goals & Roadmaps")).toHaveCount(0);
    await expect(page.getByText("View schedule")).toHaveCount(0);
    await expect(page.getByText("Current plan")).toHaveCount(0);
    await expect(page.getByText("Session & account")).toHaveCount(0);

    await assertDarkModeToggle(page, "pt-BR");
    await assertResponsiveViewports(page);

    // Navigate to consolidated /pt-BR/goals via sidebar link
    await sidebar.getByRole("link", { name: "Metas e Roteiros" }).click();
    await expect(page).toHaveURL(/\/pt-BR\/goals$/);

    await expect(
      page.getByRole("heading", { level: 1, name: "Metas e Roteiros." }),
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

    // Open shared Agenda drawer
    await page.getByRole("button", { name: "Agenda" }).click();
    const drawer = page.getByRole("dialog", { name: "Tempo semanal" });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByText("Tempo semanal")).toBeVisible();
    await expect(
      drawer.getByText("Nenhuma Agenda de estudos configurada ainda."),
    ).toBeVisible();
    await drawer.getByRole("button", { name: /Close|Fechar/i }).click();
    await expect(drawer).toBeHidden();

    // Zero untranslated English strings on /goals
    await expect(page.getByText("Goals & Roadmaps.")).toHaveCount(0);
    await expect(page.getByText("No Learning Goals yet")).toHaveCount(0);
    await expect(
      page.getByText("Pro Subscription required to create or edit goals"),
    ).toHaveCount(0);

    await assertDarkModeToggle(page, "pt-BR");
    await assertResponsiveViewports(page);
  });
});
