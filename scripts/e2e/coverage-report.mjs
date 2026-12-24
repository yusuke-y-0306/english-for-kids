import MCR from "monocart-coverage-reports";

/** ミッション画面のコードだけを対象にした E2E カバレッジの設定 */
export const coverageReport = () =>
  MCR({
    name: "missions e2e",
    outputDir: ".e2e/coverage-missions",
    reports: ["console-summary", "json-summary", "console-details"],
    entryFilter: (entry) => entry.url.includes("/_next/static/"),
    sourceFilter: (sourcePath) => /src\/(components|lib)\/missions\//.test(sourcePath),
  });
