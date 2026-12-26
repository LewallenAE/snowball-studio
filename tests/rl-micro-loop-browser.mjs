import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--no-sandbox"],
});
try {
  const url = process.env.STUDIO_TEST_URL ?? "http://127.0.0.1:3198";
  const page = await browser.newPage();
  await page.route("**/api/auth/get-session**", (route) =>
    route.fulfill({ json: null }),
  );
  await page.goto(url + "/#rl-interview-train");
  await page
    .getByRole("heading", { name: "Build a valid task from input" })
    .waitFor();
  assert.match(page.url(), /#rl-interview-training$/);
  assert.equal(
    await page
      .getByRole("button", { name: "Micro-Drills", exact: true })
      .count(),
    0,
  );
  console.log(
    "The old standalone micro-drill URL now opens function-sized Training.",
  );
} finally {
  await browser.close();
}
