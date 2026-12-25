import assert from "node:assert/strict";
import { chromium } from "playwright";

const branches = [
  "01-boot-engine",
  "02-reward-boundaries",
  "03-postgres-player",
  "04-claim-replay",
  "05-claim-http",
  "06-claim-concurrency",
  "07-worker-recovery",
];

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
try {
  for (const width of [1280, 360]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/api/auth/**", (route) =>
      route.fulfill({ json: null }),
    );
    await page.goto(process.env.STUDIO_BASE_URL || "http://127.0.0.1:3000/", {
      waitUntil: "networkidle",
    });
    const card = page.getByRole("article", {
      name: "Team Workflow: Git and Pull Requests",
    });
    const nav = page.getByRole("navigation", { name: "Unit steps" });
    assert.equal(
      await card.count(),
      0,
      "The rep does not appear on lesson cards",
    );
    for (const [i, branch] of branches.entries()) {
      const unit = nav.locator(":scope > details").nth(i);
      if (!(await unit.evaluate((e) => e.open))) {
        await unit.locator(":scope > summary").click();
      }
      await unit.getByRole("button", { name: "Unit Boss →" }).click();
      await card.waitFor();
      const rubric = page.getByRole("heading", {
        name: "What counts toward passing",
      });
      await rubric.waitFor();
      if (i === 3) {
        const checks = page.getByRole("list", {
          name: "Boss acceptance criteria",
        });
        assert.doesNotMatch(await checks.innerText(), /24 gold/);
        const setup = page.getByRole("region", {
          name: "Run the real Postgres test",
        });
        for (const part of [
          "IDLE_TEST_DATABASE_URL",
          "migrations/001_players.sql",
          "migrations/002_claims.sql",
          "go test -race ./internal/store",
          "--- PASS: TestGrantReplay",
        ])
          assert.ok((await setup.innerText()).includes(part), part);
        await checks
          .getByRole("button", { name: "Verify replay against stored gold" })
          .click();
        await page
          .getByRole("heading", {
            level: 1,
            name: "Verify replay against stored gold",
          })
          .waitFor();
        await setup.waitFor();
        await unit.getByRole("button", { name: "Unit Boss →" }).click();
      }
      const instructions = card.locator(":scope > details").first();
      assert.equal(await instructions.evaluate((e) => e.open), i === 0);
      if (i !== 0) await instructions.locator(":scope > summary").click();
      await instructions
        .getByText(`git switch -c boss/${branch}`, { exact: true })
        .waitFor();
      await instructions
        .getByText("How I proved it", { exact: false })
        .waitFor();
      await card
        .getByText("Simulate a teammate’s review", { exact: true })
        .click();
      const suggested = card.getByText("Reveal a suggested response", {
        exact: true,
      });
      await suggested.click();
      assert.equal(await suggested.locator("..").evaluate((e) => e.open), true);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
      );
    }
    await page.getByRole("button", { name: /Go Core & Concurrency/ }).click();
    await nav
      .getByRole("button", { name: "Unit Boss →" })
      .filter({ visible: true })
      .first()
      .click();
    assert.equal(
      await card.count(),
      0,
      "Other skill track bosses remain unchanged",
    );
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log(
    "All seven team-workflow boss reps passed on desktop and mobile.",
  );
} finally {
  await browser.close();
}
