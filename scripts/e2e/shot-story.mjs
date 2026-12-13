import { chromium } from "@playwright/test";
import { BASE_URL, STATE_FILE, USER_AGENT } from "./constants.mjs";

const out = process.argv[2] ?? ".verify/shots";
const browser = await chromium.launch();
const context = await browser.newContext({
  baseURL: BASE_URL,
  userAgent: USER_AGENT,
  locale: "ja-JP",
  timezoneId: "Asia/Tokyo",
  storageState: STATE_FILE,
  viewport: { width: 430, height: 932 },
  deviceScaleFactor: 2,
});
const page = await context.newPage();
const errors = [];
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});

await page.goto("/books", { waitUntil: "domcontentloaded", timeout: 120_000 });
await page.getByRole("heading", { name: /えほんを よもう/ }).waitFor({ timeout: 60_000 });
await page.screenshot({ path: `${out}/books-list.png`, fullPage: true });

await page.goto("/books/the-magic-spoon", { waitUntil: "domcontentloaded", timeout: 120_000 });
await page.getByRole("button", { name: /Sit by the window/ }).waitFor({ timeout: 60_000 });
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}/story-page1.png`, fullPage: true });

await page.getByRole("button", { name: /Sit by the window/ }).click();
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}/story-page2a.png`, fullPage: true });

const audio = await page.evaluate(() => {
  const el = document.querySelector("audio");
  return el ? { src: el.currentSrc ?? el.src, readyState: el.readyState } : null;
});

await page.getByRole("button", { name: /I'd like the star soup/ }).click();
await page.waitForTimeout(800);
await page.getByRole("button", { name: /Taste the soup/ }).click();
await page.waitForTimeout(800);
await page.getByRole("button", { name: /Hold Puff/ }).click();
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}/story-ending.png`, fullPage: true });

const marker = await page.getByText("おしまい").isVisible();
const progress = await page.evaluate(async () => {
  const res = await fetch("/api/progress", { headers: { accept: "application/json" } });
  return { status: res.status, body: await res.text() };
});

console.log(JSON.stringify({ audio, ending: marker, errors, progress }, null, 2));
await browser.close();
