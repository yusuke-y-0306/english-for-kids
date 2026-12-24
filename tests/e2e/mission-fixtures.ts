import { test as base, expect } from "@playwright/test";
import { coverageReport } from "../../scripts/e2e/coverage-report.mjs";

/**
 * ミッションの E2E 用の `test`。
 * `E2E_COVERAGE=1` のときだけ、ブラウザで動いた JS を集める (Chromium のみ)。
 */
export const test = base.extend<{ collectCoverage: void }>({
  collectCoverage: [
    async ({ page }, use) => {
      const enabled = process.env.E2E_COVERAGE === "1";
      if (enabled) await page.coverage.startJSCoverage({ resetOnNavigation: false });
      await use();
      if (enabled) await coverageReport().add(await page.coverage.stopJSCoverage());
    },
    { auto: true },
  ],
});

export { expect };
