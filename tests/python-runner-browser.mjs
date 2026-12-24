import assert from "node:assert/strict";
import { join } from "node:path";
import { chromium } from "playwright";

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  page.setDefaultTimeout(40000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const runtime = process.env.PYODIDE_ASSETS_DIR;
  if (runtime) {
    const types = {
      js: "text/javascript",
      wasm: "application/wasm",
      zip: "application/zip",
      json: "application/json",
    };
    await page
      .context()
      .route("https://cdn.jsdelivr.net/pyodide/v0.27.7/full/**", (route) => {
        const name = new URL(route.request().url()).pathname.split("/").at(-1);
        return route.fulfill({
          path: join(runtime, name),
          contentType: types[name.split(".").at(-1)],
          headers: { "access-control-allow-origin": "*" },
        });
      });
  }
  await page.goto("http://127.0.0.1:3000/", { waitUntil: "networkidle" });
  await page
    .locator(".skill-tracks summary")
    .filter({ hasText: "Interview Preparation" })
    .click();
  await page
    .locator(".skill-tracks .skill-track")
    .filter({ hasText: "Python DSA" })
    .click();
  await page.getByRole("button", { name: "Interview Problem Ladder" }).click();
  const editor = page.getByRole("textbox", { name: /Python editor/ });
  const run = page.getByRole("button", { name: "Run tests" });
  assert.equal(await run.isEnabled(), false);
  async function runAndWait(source, text) {
    await editor.fill(source);
    await run.click();
    const output = page.getByLabel("Python test results");
    await output.getByText(text, { exact: true }).waitFor();
    return output;
  }
  let result = await runAndWait(
    "def solve(nums, target):\n    return []",
    "1 of 3 tests passed.",
  );
  await result.getByText("Fail · Case 1").waitFor();
  await result
    .getByText(/Any pair of distinct indices that adds to 6/)
    .first()
    .waitFor();
  result = await runAndWait(
    "def solve(nums, target):\n    print('real Python output')\n    for i, a in enumerate(nums):\n        for j in range(i + 1, len(nums)):\n            if a + nums[j] == target:\n                return [j, i]\n    return []",
    "3 of 3 tests passed.",
  );
  await result.getByText("Printed output").click();
  await result.getByText(/real Python output/).waitFor();
  result = await runAndWait("def solve(", "Run did not complete.");
  assert.match(
    await result.getByLabel("Python error").textContent(),
    /SyntaxError/,
  );
  result = await runAndWait("while True:\n    pass", "Run did not complete.");
  await result.getByText(/Run stopped after 5 seconds/).waitFor();
  await editor.fill("while True:\n    pass");
  await run.click();
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await result.getByText("Run stopped.", { exact: true }).waitFor();
  assert.equal(
    await page.locator('iframe[title="Isolated Python runner"]').count(),
    0,
  );
  assert.deepEqual(errors, []);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  console.log(
    "Browser Python runner passed real WASM execution, mismatch, alternate answer, stdout, syntax error, timeout, cancel, and mobile layout.",
  );
} finally {
  await browser.close();
}
