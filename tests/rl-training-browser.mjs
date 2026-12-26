import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--no-sandbox"],
});
try {
  const url = process.env.STUDIO_TEST_URL ?? "http://127.0.0.1:3198";
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.route("**/api/auth/get-session**", (route) =>
    route.fulfill({ json: null }),
  );
  const bodies = [];
  page.on("response", (response) => {
    if (response.url().endsWith("/api/rl-training"))
      bodies.push(response.json());
  });
  await page.goto(url + "/#rl-interview-training");
  const lesson = page.getByRole("region", {
    name: "RL Environment and Eval Engineering Training",
  });
  await lesson
    .getByRole("heading", { name: "Declare an expected count" })
    .waitFor();
  assert.equal(await lesson.locator("pre").count(), 0);
  await lesson.getByRole("button", { name: "Show the worked example" }).click();
  await lesson.getByRole("heading", { name: "Demonstrate" }).waitFor();
  await lesson.getByRole("button", { name: "Imitate this move" }).click();
  const editor = lesson.getByRole("textbox");
  await editor.fill("expected_accepted_ids: str");
  await lesson.getByRole("button", { name: "Check this rep" }).click();
  await lesson
    .getByRole("status")
    .filter({ hasText: "required integer" })
    .waitFor();
  await page.reload();
  await lesson.getByRole("heading", { name: "Imitate", exact: true }).waitFor();
  assert.equal(await editor.inputValue(), "expected_accepted_ids: str");
  await editor.fill("expected_accepted_ids: int");
  await lesson.getByRole("button", { name: "Check this rep" }).click();
  await lesson.getByRole("heading", { name: "Practice · 1 of 2" }).waitFor();
  await editor.fill("expected_packages: int");
  await lesson.getByRole("button", { name: "Check this rep" }).click();
  await lesson.getByRole("heading", { name: "Practice · 2 of 2" }).waitFor();
  await editor.fill("expected_matches: int");
  await lesson.getByRole("button", { name: "Check this rep" }).click();
  await lesson
    .getByRole("heading", { name: "Record what the command reported" })
    .waitFor();
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  const payloads = JSON.stringify(await Promise.all(bodies));
  assert.doesNotMatch(
    payloads,
    /"answers"|"rubric"|Grader-First Validation|Async Rollout/,
  );
  console.log(
    "Training smoke passed against the actual API: guest EDIP gates, reload, mobile, and no future lesson payload.",
  );
} finally {
  await browser.close();
}
