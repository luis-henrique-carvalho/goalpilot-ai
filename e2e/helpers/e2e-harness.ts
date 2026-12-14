import { expect, type Page } from "@playwright/test";
import { createTestDb } from "../../src/test-utils/postgres-db";

/**
 * Verifies that the rendered viewport and visible cards/dialogs do not overflow or clip horizontally.
 */
export async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => {
    const clippedContainers: Array<{
      selector: string;
      scrollWidth: number;
      clientWidth: number;
    }> = [];

    for (const el of document.querySelectorAll<HTMLElement>(
      '[data-slot="card"], [role="dialog"]',
    )) {
      const style = window.getComputedStyle(el);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        el.clientWidth === 0
      ) {
        continue;
      }
      if (el.scrollWidth > el.clientWidth + 1) {
        clippedContainers.push({
          selector:
            el.getAttribute("data-slot") ??
            el.getAttribute("role") ??
            el.tagName,
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
        });
      }
    }

    return {
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      clippedContainers,
    };
  });

  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);
  expect(overflow.clippedContainers).toEqual([]);
}

/**
 * Opens a Drizzle client connected to the ephemeral test PostgreSQL database.
 */
export function createE2eDb() {
  return createTestDb();
}
