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
      innerWidth: window.innerWidth,
      clippedContainers,
    };
  });

  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);
  expect(overflow.clippedContainers).toEqual([]);
}

/**
 * Verifies that visible interactive buttons (including button-styled links and tabs)
 * meet the minimum 44px touch-target height requirement from DESIGN.md.
 */
export async function assertInteractiveButtonsMinHeight(
  page: Page,
  minHeight = 44,
): Promise<void> {
  const undersized = await page.evaluate((min) => {
    const failures: Array<{ label: string; height: number }> = [];
    const candidates = document.querySelectorAll<HTMLElement>(
      'main button, main [data-slot="button"], main [role="tab"], [role="dialog"] button, [role="dialog"] [data-slot="button"], header button, header [role="combobox"]',
    );

    for (const el of candidates) {
      const style = window.getComputedStyle(el);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        style.opacity === "0" ||
        el.closest("[data-ending-style]") !== null ||
        el.getAttribute("aria-hidden") === "true" ||
        (el.hasAttribute("data-sidebar") &&
          el.getAttribute("data-sidebar") === "rail")
      ) {
        continue;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        continue;
      }
      if (rect.height < min - 0.5) {
        failures.push({
          label:
            el.getAttribute("aria-label") ||
            el.textContent?.trim() ||
            el.tagName,
          height: Math.round(rect.height * 10) / 10,
        });
      }
    }

    return failures;
  }, minHeight);

  expect(undersized).toEqual([]);
}

/**
 * Verifies overflow and 44px touch targets across Desktop (1440x900) and Mobile (390x844, 360x780).
 */
export async function assertResponsiveViewports(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 });
  await assertNoHorizontalOverflow(page);

  await page.setViewportSize({ width: 390, height: 844 });
  await assertNoHorizontalOverflow(page);
  await assertInteractiveButtonsMinHeight(page);

  await page.setViewportSize({ width: 360, height: 780 });
  await assertNoHorizontalOverflow(page);
  await assertInteractiveButtonsMinHeight(page);

  await page.setViewportSize({ width: 1440, height: 900 });
}

/**
 * Switches between light and dark themes via ModeToggle and verifies `.dark` class toggling.
 */
export async function assertDarkModeToggle(
  page: Page,
  locale: "en" | "pt-BR",
): Promise<void> {
  const toggleLabel = locale === "pt-BR" ? "Alternar tema" : "Toggle theme";
  const darkLabel = locale === "pt-BR" ? "Escuro" : "Dark";
  const lightLabel = locale === "pt-BR" ? "Claro" : "Light";

  await page.getByRole("button", { name: toggleLabel }).click();
  await page.getByRole("menuitem", { name: darkLabel }).click();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await expect(page.getByRole("menu")).toHaveCount(0);

  await page.getByRole("button", { name: toggleLabel }).click();
  await page.getByRole("menuitem", { name: lightLabel }).click();
  await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
  await expect(page.getByRole("menu")).toHaveCount(0);
}

/**
 * Opens a Drizzle client connected to the ephemeral test PostgreSQL database.
 */
export function createE2eDb() {
  return createTestDb();
}
