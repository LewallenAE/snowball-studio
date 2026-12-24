import assert from "node:assert/strict";
import { chromium } from "playwright";

const migrationByLesson = {
  "Define a player record": "001_players",
  "Give each claim a durable identity": "002_claims",
  "Store the last accounted reward minute": "003_reward_cursor",
  "Persist pending and finished jobs": "004_reward_jobs",
};

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
try {
  for (const width of [1280, 390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/api/auth/**", (route) =>
      route.fulfill({ json: null }),
    );
    await page.goto("http://127.0.0.1:3000/");
    const nav = page.getByRole("navigation", { name: "Unit steps" });
    let lessonCount = 0;
    for (let u = 0; u < 7; u++) {
      const unit = nav.locator(":scope > details").nth(u);
      if (!(await unit.evaluate((e) => e.open)))
        await unit.locator("summary").click();
      const buttons = unit.locator(":scope > button");
      const count = await buttons.count();
      for (let i = 0; i < count - 1; i++) {
        await buttons.nth(i).click();
        const drill = page.getByRole("region", {
          name: /Build ticket walkthrough|Open pool walkthrough/,
        });
        const reference = drill.locator("[data-sprint-reference]");
        await reference.waitFor();
        const full = await reference.textContent();
        const title = await page.getByRole("heading", { level: 1 }).innerText();
        const migration = migrationByLesson[title];
        if (migration) {
          const label = reference.locator("xpath=preceding-sibling::p[1]");
          const file = "migrations/" + migration + ".sql";
          assert.match(await label.innerText(), /File:.*local Postgres/s);
          assert((await label.innerText()).includes(file));
          assert((await label.innerText()).includes("psql -X"));
        }
        if (title === "Insert and read with bound parameters") {
          const label = await reference.locator("xpath=preceding-sibling::p[1]").innerText();
          assert.match(label, /probe\.go.*pool\.Exec.*pool\.QueryRow/s);
        }
        const editor = drill.getByRole("textbox", { name: "Step 1 code" });
        assert.equal(await editor.inputValue(), "");
        const line = await drill
          .getByLabel("New code for this step")
          .textContent();
        assert.ok(full.startsWith(line));
        await editor.fill(line);
        await drill.getByRole("button", { name: "Check step 1" }).click();
        if (full.split("\n").filter((l) => l.trim()).length > 1) {
          const next = drill.getByRole("textbox", { name: "Step 2 code" });
          assert.equal(await next.inputValue(), "");
          const nextLine = await drill
            .getByLabel("New code for this step")
            .textContent();
          await next.fill(nextLine);
          await drill.getByRole("button", { name: "Check step 2" }).click();
          assert.match(
            await drill.getByRole("alert").innerText(),
            /including the earlier ones/,
          );
        } else {
          await drill.getByRole("status").waitFor();
        }
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth),
          width,
        );
        lessonCount++;
      }
      await buttons.last().click();
      await page
        .getByRole("heading", { name: "Unit Boss", exact: true })
        .waitFor();
      assert.equal(await page.locator("[data-sprint-reference]").count(), 0);
    }
    assert.equal(lessonCount, 32);
    await page.getByRole("button", { name: /Go Core & Concurrency/ }).click();
    assert.equal(await page.locator("[data-sprint-reference]").count(), 0);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(
      width +
        "px: all 32 lesson editors, seven bosses, and non-sprint isolation passed",
    );
  }
} finally {
  await browser.close();
}
