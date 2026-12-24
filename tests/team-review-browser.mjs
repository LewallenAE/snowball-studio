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

const files = [
  "main.go",
  "reward_test.go",
  "db/001_players.sql",
  "db/002_claims.sql",
  "claim_http_test.go",
  "claim_concurrency_test.go",
  "worker_test.go",
];

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
try {
  for (const width of [1280, 360, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/api/auth/**", (route) =>
      route.fulfill({ json: null }),
    );
    await page.goto("http://127.0.0.1:3000/", { waitUntil: "networkidle" });
    const card = page.getByRole("article", {
      name: "Team Workflow: Git and Pull Requests",
    });
    const guide = page.getByRole("article", {
      name: "Suggested files and folders",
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
      await guide.getByText(files[i], { exact: true }).waitFor();
      if (i === 1) {
        for (const file of ["reward.go", "main.go"]) {
          await guide.getByText(file, { exact: true }).waitFor();
        }
        await guide.getByText(/you do not import reward.go/).waitFor();
      }
      const instructions = card.locator(":scope > details").first();
      assert.equal(await instructions.evaluate((e) => e.open), i === 0);
      if (i !== 0) await instructions.locator(":scope > summary").click();
      await instructions
        .getByText(`git switch -c boss/${branch}`, { exact: true })
        .waitFor();
      const git = instructions.locator(
        'pre[aria-label="Git commands for this ticket"]',
      );
      const commands = await git.innerText();
      const lines = commands.split("\n");
      assert.equal(lines.length, 5);
      assert.equal(lines[0], "git status -sb");
      assert.match(lines[1], /^git add -- [a-zA-Z0-9_. /-]+$/);
      assert.equal(lines[2], "git diff --staged");
      assert.match(lines[3], /^git commit -m "[^"]+"$/);
      assert.equal(lines[4], `git push -u origin boss/${branch}`);
      if (i === 1) {
        assert.equal(
          commands,
          `git status -sb
git add -- reward.go reward_test.go
git diff --staged
git commit -m "Add capped offline rewards and boundary tests"
git push -u origin boss/02-reward-boundaries`,
        );
      }
      await instructions
        .getByText("How I proved it", { exact: false })
        .waitFor();
      const evidence = instructions.getByText("Evidence:", { exact: true });
      const layout = await evidence.evaluate((label) => {
        const body = label.nextElementSibling;
        return {
          afterLabel:
            body.getBoundingClientRect().top >=
            label.getBoundingClientRect().bottom,
          numbered:
            getComputedStyle(label.closest("ol")).listStyleType === "decimal",
        };
      });
      assert.deepEqual(layout, { afterLabel: true, numbered: true });
      for (const name of ["PR title", "PR description"]) {
        await instructions
          .getByRole("heading", { name, exact: true })
          .waitFor();
      }
      if (i === 1 && process.env.TEAM_REVIEW_SCREENSHOTS) {
        await instructions.screenshot({
          path: `${process.env.TEAM_REVIEW_SCREENSHOTS}/team-review-${width}.png`,
        });
      }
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
    assert.equal(await guide.count(), 0);
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log(
    "All seven team-workflow boss reps passed on desktop and mobile.",
  );
} finally {
  await browser.close();
}
