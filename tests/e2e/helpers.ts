import { AxeBuilder } from "@axe-core/playwright";
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

const WCAG_TAGS = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22aa",
  "best-practice",
];

/**
 * Sets the settings by importing a backup that holds nothing else, so each
 * test starts from a known state without clicking through them.
 * @param page - A page showing the dashboard.
 * @param settings - Settings to start from.
 */
async function importSettings(
  page: Page,
  settings: Record<string, unknown>,
): Promise<void> {
  const backup = {
    app: "fuehrerscheintest",
    exportedAt: "2026-10-31T10:00:00.000Z",
    progress: { version: 1, settings, sessions: [], answers: [] },
  };
  await page.getByLabel("Backup file").setInputFiles({
    name: "settings.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await expect(page.getByText("Imported settings.json.")).toBeVisible();
}

/**
 * Switches the page to light or dark colours without storing a choice.
 * @param page - The page.
 * @param dark - Whether to show dark mode.
 */
async function showDark(page: Page, dark: boolean): Promise<void> {
  await page.evaluate((on) => {
    document.documentElement.classList.toggle("dark", on);
  }, dark);
}

/**
 * Audits the page in one colour theme.
 * @param page - The page to audit.
 * @param dark - Whether to audit dark mode.
 * @returns The violations, each prefixed with its theme.
 */
async function violationsIn(page: Page, dark: boolean): Promise<string[]> {
  await showDark(page, dark);
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const theme = dark ? "dark" : "light";
  return results.violations.map(
    (violation) =>
      `${theme} ${violation.id}: ${violation.help} (${violation.nodes.map((node) => node.target.join(" ")).join(", ")})`,
  );
}

/**
 * Fails on any WCAG 2.2 AA or best-practice violation on the page, in light
 * and dark mode alike.
 * @param page - The page to audit.
 */
async function expectAccessible(page: Page): Promise<void> {
  // Instant colour transitions, so neither audit samples a half-faded state.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const wasDark = await page.evaluate(() =>
    document.documentElement.classList.contains("dark"),
  );
  const found = [
    ...(await violationsIn(page, false)),
    ...(await violationsIn(page, true)),
  ];
  await showDark(page, wasDark);
  expect(found).toStrictEqual([]);
}

/**
 * Opens the dashboard with an exam date set.
 * @param page - The page.
 * @param patch - Settings to use instead of the defaults.
 */
async function openDashboard(
  page: Page,
  patch: Record<string, unknown> = {},
): Promise<void> {
  await page.goto("/");
  await importSettings(page, {
    examDate: "2030-11-11",
    showEnglish: true,
    shuffleOptions: true,
    ...patch,
  });
}

export { expectAccessible, openDashboard };
