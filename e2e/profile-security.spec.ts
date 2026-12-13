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

test.describe("Profile security & self-service account deletion", () => {
  test.use({ locale: "en-US" });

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

  test("displays active sessions and connected accounts and deletes a disposable account cleanly", async ({
    page,
  }) => {
    const email = `e2e-delete-${randomUUID()}@example.com`;
    const password = "DisposablePassword123!";
    createdEmails.push(email);

    await page.goto("/en/sign-up");
    await page.getByLabel("Full name").fill("Disposable User");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Confirm password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page).toHaveURL(
      new RegExp(`/en/verify-email\\?email=${encodeURIComponent(email)}`),
    );

    const secret = resolveBetterAuthSecret();
    const verificationToken = await createEmailVerificationToken(secret, email);
    await page.goto(
      `/api/auth/verify-email?token=${encodeURIComponent(verificationToken)}&callbackURL=${encodeURIComponent("/en/profile")}`,
    );

    await expect(page).toHaveURL(/\/en\/profile$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Profile" }),
    ).toBeVisible();

    await expect(
      page.getByText("Active sessions", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Current session", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Connected accounts", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Email & password", { exact: true }),
    ).toBeVisible();

    await assertNoHorizontalOverflow(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await assertNoHorizontalOverflow(page);
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.getByRole("button", { name: "Delete account" }).click();
    await expect(
      page.getByRole("heading", { name: "Delete your account permanently?" }),
    ).toBeVisible();

    await page.getByLabel("Confirm with your password").fill(password);
    await page.getByRole("button", { name: "Delete my account" }).click();

    await expect(page).toHaveURL(/\/en\/sign-in$/);

    await page.goto("/en/profile");
    await expect(page).toHaveURL(/\/en\/sign-in\?callbackUrl=%2Fen%2Fprofile/);

    const dbCtx = createE2eDb();
    try {
      const remaining = await dbCtx.db
        .select({ id: user.id })
        .from(user)
        .where(eq(user.email, email));
      expect(remaining).toHaveLength(0);
    } finally {
      await dbCtx.cleanup();
    }
  });
});
