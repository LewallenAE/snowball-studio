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
  await page.goto(url + "/#rl-interview-train");
  const lesson = page.getByRole("region", {
    name: "RL Environment and Eval Engineering Training",
  });
  await lesson
    .getByRole("heading", { name: "Build a valid task from input" })
    .waitFor();
  assert.match(page.url(), /#rl-interview-training$/);
  assert.equal(await lesson.locator("pre").count(), 0);
  await lesson.getByRole("button", { name: "Show the worked example" }).click();
  await lesson.getByRole("heading", { name: "Demonstrate" }).waitFor();
  const example = lesson.locator('pre[aria-label="Worked example code"]');
  const original = await example.textContent();
  assert.match(original, /def build_task/);
  await lesson.getByRole("button", { name: "Imitate this move" }).click();
  await lesson.getByRole("heading", { name: "Imitate", exact: true }).waitFor();
  assert.equal(await example.textContent(), original);
  const editor = lesson.getByRole("textbox", { name: "Your function" });
  await editor.fill("expected_accepted_ids: str");
  await lesson.getByRole("button", { name: "Check this rep" }).click();
  await lesson
    .getByRole("status")
    .filter({ hasText: "Emit a complete function" })
    .waitFor();
  await page.reload();
  await lesson.getByRole("heading", { name: "Imitate", exact: true }).waitFor();
  assert.equal(await editor.inputValue(), "expected_accepted_ids: str");
  assert.equal(await example.textContent(), original);
  await editor.fill(`def build_returns_task(task_id, expected_rows):
    return Task(task_id=task_id.strip(), expected_rows=expected_rows)`);
  await lesson.getByRole("button", { name: "Check this rep" }).click();
  await lesson.getByRole("heading", { name: "Practice · 1 of 2" }).waitFor();
  assert.equal(await example.textContent(), original);
  await editor.fill(`def build_shipment_task(task_id, expected_rows):
    clean_id = task_id.strip().lower()
    return Task(task_id=clean_id, expected_rows=expected_rows)`);
  await lesson.getByRole("button", { name: "Check this rep" }).click();
  await lesson.getByRole("heading", { name: "Practice · 2 of 2" }).waitFor();
  assert.equal(await example.textContent(), original);
  await editor.fill(`def build_reconcile_task(task_id, expected_rows):
    clean_id = task_id.strip().removeprefix('job:')
    return Task(task_id=clean_id, expected_rows=expected_rows)`);
  await lesson.getByRole("button", { name: "Check this rep" }).click();
  await lesson
    .getByRole("heading", { name: "Capture a process observation" })
    .waitFor();
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  assert.equal(
    await example.count(),
    0,
    "Don't show the previous move's example in the new explanation",
  );
  const payloads = JSON.stringify(await Promise.all(bodies));
  assert.doesNotMatch(
    payloads,
    /"answers"|"rubric"|Grader-First Validation|Async Rollout/,
  );
  console.log(
    "Training smoke passed against the actual API: old bookmark routes to Training, full functions pass, refresh retains the rep, example stays visible, next function opens.",
  );
} finally {
  await browser.close();
}
