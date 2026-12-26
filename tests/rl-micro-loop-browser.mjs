import assert from "node:assert/strict";
import { chromium } from "playwright";

const url = process.env.STUDIO_TEST_URL ?? "http://127.0.0.1:3198";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/api/auth/get-session**", (route) =>
    route.fulfill({ json: null }),
  );
  await page.goto(url + "/#rl-interview-train");
  const lesson = page.getByRole("region", { name: "RL micro-loop" });
  await lesson.getByRole("heading", { name: "Explain", exact: true }).waitFor();
  assert.equal(await lesson.locator("pre").count(), 0);
  await lesson.getByRole("button", { name: "Show one line" }).click();
  await lesson
    .getByRole("heading", { name: "Demonstrate", exact: true })
    .waitFor();
  assert.match(
    await lesson.locator("pre").first().textContent(),
    /^expected_rows: int$/,
  );
  await lesson.getByRole("button", { name: "Imitate this move" }).click();
  const editor = lesson.getByRole("textbox");
  await editor.fill("expected_accepted_ids: str");
  await lesson.getByRole("button", { name: "Check this rep" }).click();
  await lesson
    .getByRole("status")
    .filter({ hasText: "must require an integer" })
    .waitFor();
  assert.equal(
    await lesson.getByRole("button", { name: "Start practice" }).count(),
    0,
  );

  await page.reload();
  await lesson
    .getByRole("status")
    .filter({ hasText: "must require an integer" })
    .waitFor();
  assert.equal(await editor.inputValue(), "expected_accepted_ids: str");
  await editor.fill("expected_accepted_ids: int");
  await lesson.getByRole("button", { name: "Check this rep" }).click();
  await lesson.getByRole("button", { name: "Start practice" }).click();
  const example = lesson.locator('pre[aria-label="Worked example code"]');
  assert.equal(await example.textContent(), "expected_rows: int");
  assert.equal(await editor.inputValue(), "");
  assert.equal(
    await lesson.getByText("expected_matches", { exact: true }).count(),
    0,
  );

  await editor.fill("expected_packages: int");
  await lesson.getByRole("button", { name: "Check this rep" }).click();
  await lesson.getByRole("button", { name: "Next practice rep" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await lesson
    .getByRole("heading", { name: "Practice · Rep 2 of 2" })
    .waitFor();
  assert.equal(await example.textContent(), "expected_rows: int");
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await editor.fill("expected_matches: int");
  await lesson.getByRole("button", { name: "Check this rep" }).click();
  await lesson.getByRole("button", { name: "Finish this micro-loop" }).click();
  await lesson.getByText(/Step 1 is not yet qualified/).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Micro-loop smoke passed: teach, show, imitate, correct, reload, guided practice, and mobile.",
  );
} finally {
  await browser.close();
}
