import { expect, type Page } from "@playwright/test";
import { createTestDb } from "../../src/test-utils/postgres-db";

/**
 * Verifies that the rendered viewport does not overflow horizontally.
 */
export async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);
}

/**
 * Opens a Drizzle client connected to the ephemeral test PostgreSQL database.
 */
export function createE2eDb() {
  return createTestDb();
}
