import assert from "node:assert/strict";
import { chromium } from "playwright";
import { CaissonError } from "../src/lib/caisson.ts";
import { handleCaisson } from "../src/lib/caisson-http.ts";

const base = new URL(process.env.STUDIO_URL ?? "http://127.0.0.1:3000");
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
const viewports = [
  { width: 1340, height: 900 },
  { width: 390, height: 844 },
];
try {
  for (const viewport of viewports) {
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(base.href);
    await page
      .getByRole("button", { name: /Applied AI & Post-Training/ })
      .click();
    const panel = page.getByRole("region", { name: "Caisson curriculum" });
    await panel
      .getByRole("heading", { name: /Scope a verifiable problem/ })
      .waitFor();
    const nav = page.getByRole("navigation", { name: "Caisson roadmap" });
    assert.equal(await nav.locator("summary").count(), 5);
    assert.equal(await nav.locator("button").count(), 26);
    assert.equal(await nav.locator("button:disabled").count(), 25);
    assert.equal(
      await page.getByText("Package scaffolding", { exact: true }).count(),
      0,
    );
    assert.equal(
      await page.locator('a[href="/caisson/starter.zip"]').count(),
      0,
    );
    assert.equal(
      await page
        .getByText("Write an unambiguous prompt & I/O contract", {
          exact: false,
        })
        .count(),
      0,
    );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    );
    await page
      .getByRole("button", { name: "Local Workbook", exact: true })
      .click();
    assert.equal(await panel.count(), 0);
    await page
      .getByRole("link", { name: "Download the blind agent task" })
      .waitFor();
    await page
      .getByRole("button", { name: "Legacy Units", exact: true })
      .click();
    await page
      .getByRole("heading", { name: "Package scaffolding", exact: true })
      .waitFor();
    await page.getByRole("button", { name: "Curriculum", exact: true }).click();
    await page.reload();
    await panel
      .getByRole("heading", { name: /Scope a verifiable problem/ })
      .waitFor();
    assert.deepEqual(errors, []);
    await page.close();
  }
  const page = await browser.newPage();
  let map = {};
  const service = {
    account: async () => ({ subject: "browser-student", canUseAI: true }),
    load: async () => map,
    save: async (_, id, version, state) => {
      if ((map[id]?.version ?? 0) !== version)
        throw new CaissonError("Stale", 409);
      map = { ...map, [id]: state };
      return map;
    },
    grade: async ({ fixture, reasoning }) => ({
      inScope: true,
      hits: reasoning === "incomplete" ? [] : fixture.rubric,
    }),
  };
  await page.route("**/api/caisson**", async (route) => {
    const req = route.request();
    const result = await handleCaisson(
      new Request(req.url(), {
        method: req.method(),
        headers: { origin: base.origin },
        body: req.postData() ?? undefined,
      }),
      service,
    );
    await route.fulfill({
      status: result.status,
      contentType: "application/json",
      body: await result.text(),
    });
  });
  await page.goto(new URL("/#caisson", base).href);
  const panel = page.getByRole("region", { name: "Caisson curriculum" });
  const start = panel.getByRole("button", {
    name: "Hide Reference & Start Drill",
  });
  const answer = panel.getByRole("textbox", { name: "Your answer" });
  const submit = panel.getByRole("button", { name: "Submit answer" });
  for (const level of [
    "Remember",
    "Understand",
    "Apply",
    "Analyze",
    "Evaluate",
    "Create",
  ]) {
    await start.click();
    await panel
      .getByRole("heading", { name: level + " Drill", exact: true })
      .waitFor();
    assert.equal(
      await panel.getByRole("article", { name: "Reference" }).count(),
      0,
    );
    if (level === "Remember") {
      await answer.fill("incomplete");
      await submit.click();
      await panel
        .getByRole("status")
        .getByText(/needs more evidence/)
        .waitFor();
      await page.reload();
      await answer.waitFor();
      assert.deepEqual(map["s1-p1"].weakSpots, ["Remember deliverable"]);
      const persisted = structuredClone(map);
      await page
        .getByRole("button", { name: "Legacy Units", exact: true })
        .click();
      await page.route("**/api/mentor", async (route) => {
        assert.deepEqual(route.request().postDataJSON().history, []);
        await route.fulfill({ json: { answer: "Separate mentor reply" } });
      });
      await page
        .getByRole("button", { name: "Ask Mentor", exact: true })
        .click();
      const chat = page.getByRole("dialog");
      await chat
        .getByRole("textbox", { name: "Your question" })
        .fill("Separate mentor conversation");
      await chat.getByRole("button", { name: "Ask", exact: true }).click();
      await chat.getByText("Separate mentor reply").waitFor();
      await chat.getByRole("button", { name: "Close mentor" }).click();
      await page
        .getByRole("button", { name: "Curriculum", exact: true })
        .click();
      await answer.waitFor();
      assert.deepEqual(map, persisted);
      await panel.getByRole("button", { name: "Review Reference" }).click();
      await start.click();
      await answer.waitFor();
    }
    await answer.fill("The mock grader accepts this deliverable.");
    await submit.click();
    await panel
      .getByRole("heading", { name: level + " Interview Gate", exact: true })
      .waitFor();
    if (level === "Remember") {
      await page.reload();
      await panel
        .getByRole("heading", { name: level + " Interview Gate", exact: true })
        .waitFor();
    }
    await answer.fill("The mock grader accepts this defense.");
    await submit.click();
  }
  await panel.getByRole("button", { name: "Open next subprocess" }).click();
  await panel
    .getByRole("heading", {
      name: "Write an unambiguous prompt & I/O contract",
      exact: true,
    })
    .waitFor();
  assert.equal(map["s1-p1"].interview_passed.length, 6);
  await page.close();
  console.log(
    "Caisson curriculum passed desktop/mobile isolation, six-tier browser unlock, interview resume and Ask Mentor isolation.",
  );
} finally {
  await browser.close();
}
