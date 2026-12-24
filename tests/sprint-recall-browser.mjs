import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
        const verify = drill.locator("[data-verify-command]");
        const label = reference.locator("xpath=preceding-sibling::p[1]");
        assert(await label.getAttribute("data-file-target"), title);
        assert((await verify.innerText()).includes("Run / verify"), title);
        if (migration) {
          assert.equal(
            await label.getAttribute("data-file-target"),
            "migrations/" + migration + ".sql",
          );
          assert(
            (await verify.innerText()).includes('psql -X "$DATABASE_URL"'),
          );
        }
        if (title === "Insert and read with bound parameters") {
          assert.equal(
            await label.getAttribute("data-file-target"),
            "internal/store/player.go",
          );
          const before = drill.locator("[data-before-verify]");
          await before.waitFor({ state: "visible" });
          assert.match(
            await before.innerText(),
            /mkdir -p cmd\/dbprobe[\s\S]*cmd\/dbprobe\/main.go/,
          );
          assert.equal(
            await before.evaluate((node) =>
              node.nextElementSibling?.hasAttribute("data-verify-command"),
            ),
            true,
          );
          assert((await verify.innerText()).includes("go run ./cmd/dbprobe"));
        }
        const editor = drill.getByRole("textbox", { name: "Step 1 code" });
        assert.equal(await editor.inputValue(), "");
        const line = await drill
          .getByLabel("New code for this step")
          .textContent();
        assert.ok(full.includes(line.trim()), title);
        assert.equal(
          await drill
            .getByText("File setup and wiring", { exact: true })
            .count(),
          0,
        );
        assert.equal(await reference.count(), 1);
        if (title === "Wait for readiness") {
          const setup = drill.locator("[data-local-database-setup]");
          assert((await setup.innerText()).includes("cp .env.example .env"));
          assert((await setup.innerText()).includes(". ./.env"));
          assert((await setup.innerText()).includes("DB_PASSWORD"));
          const template = setup.locator("[data-env-example]");
          assert(await template.isVisible());
          assert.match(
            await template.innerText(),
            /^DATABASE_URL=postgresql:/m,
          );
          assert.match(
            await setup.locator("[data-env-ignore]").innerText(),
            /^\.env$/m,
          );
          assert.match(
            await setup.innerText(),
            /DB_PASSWORD=change-me-local-only[\s\S]*DATABASE_URL=postgresql:[\s\S]*cp \.env.example \.env/,
          );
          if (width === 1280) {
            await setup
              .getByText("Or create .env.example from your WSL2 terminal", {
                exact: true,
              })
              .click();
            const create = await setup
              .locator("[data-create-env-example]")
              .innerText();
            const cwd = mkdtempSync(join(tmpdir(), "studio-env-create-"));
            try {
              const codes = await setup
                .locator("ol > li > pre")
                .allTextContents();
              const copy = codes.find((s) =>
                s.includes("cp .env.example .env"),
              );
              const load = codes.find((s) => s.includes(". ./.env"));
              assert(copy && load);
              const result = spawnSync(
                "bash",
                [
                  "-ec",
                  create +
                    "\n" +
                    copy +
                    "\n" +
                    load +
                    "\nprintenv DATABASE_URL",
                ],
                { cwd, encoding: "utf8" },
              );
              assert.equal(result.status, 0, result.stderr);
              assert.equal(
                readFileSync(join(cwd, ".env.example"), "utf8"),
                (await template.textContent()) + "\n",
              );
              await setup
                .getByText("Or create .env.example from your WSL2 terminal", {
                  exact: true,
                })
                .click();
              assert.equal(
                new URL(result.stdout.trim()).password,
                "change-me-local-only",
              );
            } finally {
              rmSync(cwd, { recursive: true, force: true });
            }
          }

          assert.match(
            await setup.innerText(),
            /Create the file[\s\S]*cp \.env.example \.env[\s\S]*No existing password is needed[\s\S]*existing password in both places[\s\S]*Load your \.env/,
          );
          assert.equal(
            await setup.evaluate((el) => el.nextElementSibling?.tagName),
            "DETAILS",
          );
          const files = drill.getByRole("combobox", { name: "Reference file" });
          await files.selectOption(".env.example");
          assert.match(
            await reference.textContent(),
            /DB_PASSWORD=change-me-local-only/,
          );
          assert.match(
            await reference.textContent(),
            /DATABASE_URL=postgresql:/,
          );
          await files.selectOption(".gitignore");
          assert.match(await reference.textContent(), /(^|\n)\.env(\n|$)/);
          await files.selectOption("Terminal (repo root)");
        }
        if (title === "Open and probe one local pool") {
          assert.match(full, /^package db[\s\S]*import[\s\S]*func OpenPool/);
        }
        if (title === "Insert and read with bound parameters") {
          assert.match(
            full,
            /^package store[\s\S]*func InsertAndRead[\s\S]*Scan/,
          );
          const files = drill.getByRole("combobox", { name: "Reference file" });
          await files.selectOption("cmd/dbprobe/main.go");
          assert.match(
            await reference.textContent(),
            /^package main[\s\S]*store\.InsertAndRead/,
          );
          assert.equal(await reference.count(), 1);
          await files.selectOption("internal/store/player.go");
          assert.match(await reference.textContent(), /^package store/);
        }
        await editor.fill(line);
        await drill.getByRole("button", { name: "Check step 1" }).click();
        if (await drill.getByRole("textbox", { name: "Step 2 code" }).count()) {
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
      if (u === 2) {
        await page.getByText("Files for this PR", { exact: true }).click();
        const files = page
          .getByText("Files for this PR", { exact: true })
          .locator("..");
        assert(
          await files.getByText(".env.example", { exact: true }).isVisible(),
        );
        assert(
          await files.getByText(".gitignore", { exact: true }).isVisible(),
        );
        assert.equal(
          await files
            .locator("li")
            .filter({ hasText: /^\.env$/ })
            .count(),
          0,
        );
      }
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
