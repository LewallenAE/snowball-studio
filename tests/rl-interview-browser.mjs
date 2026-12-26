import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.STUDIO_TEST_URL ?? "http://127.0.0.1:3198";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/api/auth/get-session**", route => route.fulfill({ json: null }));
  await page.goto(base + "/#rl-interview-0");
  await page.getByRole("heading", { name: /Module 0.*45-minute/i }).waitFor();
  await page.getByRole("button", { name: "NEXT", exact: true }).click();
  await page.getByRole("heading", { name: /Module 1.*Sandboxed/ }).waitFor();
  assert.match(page.url(), /#rl-interview-1$/);
  const guide = page.getByRole("region", { name: "RL Environment and Eval Interview Prep" });
  assert.deepEqual((await guide.getByRole("heading", { level: 2, name: /^[1-8]\./ }).allTextContents()).map(s => s[0]), ["1","2","3","4","5","6","7","8"]);
  await page.reload();
  await page.getByRole("heading", { name: /Module 1.*Sandboxed/ }).waitFor();
  await page.getByRole("button", { name: "NEXT", exact: true }).click();
  await guide.getByRole("status").filter({ hasText: "Module 2 is gated" }).waitFor();
  await page.getByRole("button", { name: "DRILL 1", exact: true }).click();
  const submit = page.getByRole("button", { name: "Submit answer" });
  assert.equal(await submit.isDisabled(), true);
  assert.equal(await page.getByText("Self-review · Hiring-bar rubric").count(), 0);
  for (let n = 1; n <= 5; n++) {
    await page.getByText(`Stage ${n} of 5`, { exact: true }).waitFor();
    await page.getByRole("textbox", { name: "Your interview answer" }).fill(`Test answer ${n}`);
    await submit.click();
  }
  await page.getByText("Self-review · Hiring-bar rubric").waitFor();
  await page.getByText("Test answer 5", { exact: true }).waitFor();
  await page.getByRole("button", { name: "ARTIFACT 1", exact: true }).click();
  await page.getByRole("heading", { name: /Artifact drill/ }).waitFor();
  await page.getByRole("button", { name: "COACH 1", exact: true }).click();
  await page.getByRole("heading", { name: /Guided build/ }).waitFor();
  await page.getByRole("button", { name: "Curriculum", exact: true }).click();
  assert.equal(await guide.count(), 0);
  await page.goto(base + "/#caisson-Q01");
  await page.getByRole("button", { name: "Curriculum", exact: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Curriculum", exact: true }).getAttribute("aria-pressed"), "true");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/#rl-interview-1");
  await page.getByRole("heading", { name: /Module 1.*Sandboxed/ }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.deepEqual(errors, []);
  console.log("Interview guide browser smoke passed: deep links, gated content, five-stage drill, coach, artifact, Caisson route and mobile.");
} finally {
  await browser.close();
}
