import { expect, test } from "@playwright/test";
import { assertNoHorizontalOverflow } from "./helpers/e2e-harness";

test.describe("Landing page", () => {
  test("renders hero heading without horizontal overflow on desktop and mobile", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await assertNoHorizontalOverflow(page);
  });
});
