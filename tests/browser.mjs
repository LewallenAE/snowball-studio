import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(7000);
  let requests = 0;
  await page.route("**/api/auth/**", (r) =>
    r.fulfill({
      json: {
        session: {
          id: "s",
          userId: "u",
          expiresAt: "2099-01-01T00:00:00.000Z",
        },
        user: { id: "u", email: "owner@example.org", emailVerified: true },
      },
    }),
  );
  await page.route("**/api/practice", (r) => {
    const { action } = r.request().postDataJSON();
    requests++;
    const drills = ["a", "b"].map((id) => ({
      id,
      prompt: "Ticket " + id,
      passed: null,
    }));
    return r.fulfill({
      json: {
        drills: action === "state" ? [] : drills,
        progress: null,
        locked: action === "lock_in" ? ["dirs"] : [],
        deficiencies: [],
        models: ["test"],
        bossAssessment:
          action === "boss"
            ? {
                report: {
                  qualified: true,
                  summary: "Approved",
                  criteria: [
                    { criterion: "Fixture", passed: true, note: "OK" },
                  ],
                },
              }
            : null,
      },
    });
  });
  await page.goto("http://127.0.0.1:3000/", { waitUntil: "networkidle" });
  const modules = page.locator("aside > button");
  assert.equal(await modules.count(), 7);
  assert.match(await modules.first().innerText(), /Raven Idle Express/);
  const heading = page.locator("h1");
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    for (let i = 0; i < 7; i++) {
      await modules.nth(i).click();
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      assert.equal((await page.locator("tbody tr").count()) >= 2, true);
    }
    await modules.first().click();
    await page.getByLabel("Drill 1").fill("mkdir -p internal/ledger");
    await page.getByLabel("Drill 1").press("Control+Enter");
    assert.match(await page.locator("output").first().innerText(), /Matches/);
    await page.getByRole("button", { name: "Generate Batch (5)" }).click();
    await page.getByText("Ticket a", { exact: true }).waitFor();
    const before = requests;
    await page.getByText("Next Queued Drill →").click();
    await page.getByText("Ticket b", { exact: true }).waitFor();
    assert.equal(requests, before);
    await page.getByText("Lock In Concept").click();
    await page.getByText("✓ Nested directory creation").waitFor();
    await page.locator("nav details[open]").getByText("Unit Boss →").click();
    assert.equal(await heading.innerText(), "Unit Boss");
    await page.getByLabel("Your IDE Code").fill("sample");
    await page.getByLabel("Terminal / Test Output").fill("success");
    await page.getByText("Verify Boss Ticket").click();
    await page.getByText("Qualified", { exact: true }).waitFor();
    console.log(width, "passed");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
