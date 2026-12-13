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

test.describe("Profile avatar upload & storage route E2E", () => {
  const createdEmails: string[] = [];

  test.afterAll(async () => {
    if (createdEmails.length === 0) {
      return;
    }

    const dbCtx = createE2eDb();
    try {
      for (const email of createdEmails) {
        const [existingUser] = await dbCtx.db
          .select({ id: user.id })
          .from(user)
          .where(eq(user.email, email));

        if (existingUser) {
          await dbCtx.db
            .delete(verification)
            .where(eq(verification.value, existingUser.id));
        }

        await dbCtx.db
          .delete(verification)
          .where(eq(verification.identifier, email));
        await dbCtx.db.delete(user).where(eq(user.email, email));
      }
    } finally {
      await dbCtx.cleanup();
    }
  });

  test("renders accessible avatar upload control in en and pt-BR and rejects invalid files", async ({
    page,
    request,
  }) => {
    const email = `avatar-e2e-${randomUUID()}@example.com`;
    const password = "AvatarPassword123!";
    createdEmails.push(email);

    await page.goto("/en/sign-up");
    await page.getByLabel("Full name").fill("Grace Hopper");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Confirm password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/en\/verify-email/);

    const secret = resolveBetterAuthSecret();
    const token = await createEmailVerificationToken(secret, email);
    await page.goto(
      `/api/auth/verify-email?token=${encodeURIComponent(token)}&callbackURL=${encodeURIComponent("/en/profile")}`,
    );
    await expect(page).toHaveURL(/\/en\/profile$/);

    await expect(
      page.getByRole("button", { name: "Upload photo" }),
    ).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await page.getByLabel("Upload avatar image").setInputFiles({
      name: "invalid.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from("<svg></svg>"),
    });
    await expect(
      page.getByText("Unsupported image format. Upload PNG, JPEG, or WebP."),
    ).toBeVisible();

    await page.goto("/pt-BR/profile");
    await expect(
      page.getByRole("button", { name: "Enviar foto" }),
    ).toBeVisible();
    await page.getByLabel("Enviar imagem de avatar").setInputFiles({
      name: "invalid.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from("<svg></svg>"),
    });
    await expect(
      page.getByText(
        "Formato de imagem não suportado. Envie PNG, JPEG ou WebP.",
      ),
    ).toBeVisible();

    const traversalResponse = await request.get(
      "/api/storage/avatar/usr_1/extra/bad.png",
    );
    expect(traversalResponse.status()).toBe(404);
  });
});
