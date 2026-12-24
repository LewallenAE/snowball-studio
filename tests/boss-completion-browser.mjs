import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
try {
  for (const width of [1280, 360]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const title = "01 · Boot a runnable Go repo";
    const submissions = [false, true, false];
    let completed = false;
    let report;
    await page.route("**/api/auth/**", (route) =>
      route.fulfill({
        json: {
          session: {
            id: "fixture",
            userId: "owner",
            expiresAt: "2099-01-01T00:00:00.000Z",
          },
          user: {
            id: "owner",
            email: "owner@example.org",
            emailVerified: true,
          },
        },
      }),
    );
    await page.route("**/api/practice", (route) => {
      const data = route.request().postDataJSON();
      if (data.action === "models")
        return route.fulfill({ json: { models: [] } });
      if (data.action === "boss") {
        assert.equal(data.chunk, "riMain");
        assert.equal(data.sprint, true);
        assert.doesNotMatch(data.terminalOutput, /fake-review-secret/);
        assert.match(data.terminalOutput, /REDACTED/);
        assert.match(data.terminalOutput, /engine ready/);
        const qualified = submissions.shift();
        assert.equal(typeof qualified, "boolean");
        completed ||= qualified;
        report = {
          qualified,
          summary: qualified
            ? "The fixture passed."
            : "The fixture needs work.",
          criteria: [],
        };
      }
      return route.fulfill({
        json: {
          canUseAI: true,
          locked: [],
          qualifiedBosses: completed ? [title] : [],
          drills: [],
          deficiencies: [],
          bossAssessment: report ? { report } : undefined,
        },
      });
    });
    await page.goto("http://127.0.0.1:3000/", { waitUntil: "networkidle" });
    const nav = page.getByRole("navigation", { name: "Unit steps" });
    const first = nav.locator(":scope > details").nth(0);
    const second = nav.locator(":scope > details").nth(1);
    const check = first.getByRole("button", { name: "Unit Boss, complete" });
    const badge = page.getByText("Boss complete", { exact: false });
    await first
      .getByRole("button", { name: "Unit Boss →", exact: true })
      .click();
    const submit = page.getByRole("button", { name: "Verify Boss Ticket" });
    await page.getByLabel("Your IDE Code").fill("package main");
    await page
      .getByLabel("Terminal / Test Output")
      .fill(
        "DATABASE_URL=postgres://postgres:fake-review-secret@localhost/postgres\nengine ready",
      );
    await submit.click();
    await page.getByRole("heading", { name: "Needs work" }).waitFor();
    assert.equal(await check.count(), 0);
    assert.equal(await badge.count(), 0);

    await submit.click();
    await page.getByRole("heading", { name: "Qualified" }).waitFor();
    await check.waitFor();
    await badge.waitFor();

    await submit.click();
    await page.getByRole("heading", { name: "Needs work" }).waitFor();
    await check.waitFor();
    await badge.waitFor();
    assert.deepEqual(submissions, []);

    await page.reload({ waitUntil: "networkidle" });
    await check.click();
    await badge.waitFor();
    await second.locator(":scope > summary").click();
    await second
      .getByRole("button", { name: "Unit Boss →", exact: true })
      .click();
    assert.equal(await badge.count(), 0);
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log(
    "Boss check appears only after passing and survives retry, navigation and reload.",
  );
} finally {
  await browser.close();
}
