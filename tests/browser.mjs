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
  const oldDrill = {
    id: "legacy",
    batch_key: "previous",
    prompt:
      "Package tree · In Bash create db, http and ledger under internal with one expansion.",
    passed: true,
  };
  let drills = [oldDrill];
  await page.route("**/api/practice", (r) => {
    const { action, chunk, id, answer } = r.request().postDataJSON();
    requests++;
    if (action === "follow_up") {
      assert.equal(typeof answer, "string");
      const selector = r.request().postDataJSON().selector;
      assert(["boss", "lesson"].includes(selector.kind));
      if (answer === "provider error")
        return r.fulfill({
          status: 422,
          json: { error: "Grader unavailable. Retry." },
        });
      return r.fulfill({
        json: {
          passed: answer === "correct answer",
          advice:
            answer === "correct answer"
              ? "Correct mechanism"
              : "Name the transaction boundary",
          graded_by: "test/scorer",
        },
      });
    }
    if (action === "generate_batch")
      drills = [
        ...["a", "b", "c", "d", "e"].map((id) => ({
          id,
          batch_key: "current",
          prompt: "Ticket " + id,
          passed: null,
          curated: true,
        })),
        oldDrill,
      ];
    if (action === "submit") {
      if (answer === "draft")
        return r.fulfill({
          status: 422,
          json: { error: "No attempt or miss was recorded." },
        });
      const drill = drills.find((d) => d.id === id);
      Object.assign(drill, {
        passed: true,
        answer,
        feedback: { advice: "Correct", graded_by: "test/scorer" },
      });
    }
    return r.fulfill({
      json: {
        drills: chunk === "tree" ? drills : [],
        ...(action === "submit" ? { passed: true, advice: "Correct" } : {}),
        progress: null,
        locked: action === "lock_in" ? ["tree"] : [],
        qualifiedBosses: [],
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
  const skillTracks = page.getByRole("navigation", { name: "SKILL TRACKS" });
  const modules = skillTracks.locator(".skill-track");
  async function chooseTrack(track) {
    const group = track.locator("xpath=ancestor::details[1]");
    if ((await group.count()) && !(await group.evaluate((e) => e.open))) {
      await group.locator(":scope > summary").click();
    }
    await track.click();
  }
  assert.equal(await modules.count(), 7);
  assert.match(
    await modules.first().innerText(),
    /Go Backend Sprint: Idle Engine/,
  );
  const groups = skillTracks.locator("details");
  assert.deepEqual(await groups.locator("summary").allTextContents(), [
    "Golang",
    "Databases",
    "AI",
    "Interview Preparation",
  ]);
  assert.deepEqual(await groups.first().getByRole("button").allTextContents(), [
    "01Go Backend Sprint: Idle Engine",
    "02Go Core & Concurrency",
    "03Go Backend",
    "04Go Platform",
  ]);
  assert.equal(await groups.nth(1).getByRole("button").count(), 0);
  assert.equal(await groups.nth(2).getByRole("button").count(), 0);
  await page.getByText("SKILL TRACKS", { exact: true }).waitFor();
  const heading = page.locator("h1");
  assert.equal(await page.locator("nav details").count(), 7);
  assert.equal(await page.locator("nav details button").count(), 39);
  const progressPanel = page.getByRole("region", {
    name: "Progress and levels",
  });
  const sprintBar = progressPanel.getByRole("progressbar", {
    name: "Go Backend Sprint: Idle Engine progress",
  });
  await sprintBar.waitFor();
  assert.equal(await sprintBar.getAttribute("value"), "0");
  assert.equal(await sprintBar.getAttribute("max"), "39");
  await progressPanel.getByText("All levels and how to earn them").click();
  await progressPanel
    .getByRole("progressbar", { name: "Python & DSA progress" })
    .waitFor();
  await progressPanel.getByText("All levels and how to earn them").click();

  // A fresh learner can traverse every card and build ticket without completing AI drills.
  for (let i = 0; i < 38; i++) {
    await page
      .locator(".dsa-lesson-view > button")
      .filter({ hasText: "Next ·" })
      .click();
  }
  assert.equal(await heading.innerText(), "Unit Boss");
  await page.getByText(/Show a non-skipped verbose test run/).waitFor();
  await page.getByText("Interview Follow-Up", { exact: true }).waitFor();
  await page
    .getByText(/would it also make an external notification exactly once/)
    .waitFor();
  const editorFollow = page.locator('textarea[aria-label^="Answer:"]');
  await page.getByText("Practice answer with AI", { exact: true }).click();
  const modelNote = page.getByText(/Uses the configured default AI model/);
  const noteLayout = await modelNote.evaluate((note) => {
    const box = note.getBoundingClientRect();
    const button = note.previousElementSibling.getBoundingClientRect();
    return {
      centered: getComputedStyle(note).textAlign === "center",
      below: box.top > button.bottom,
    };
  });
  assert.deepEqual(noteLayout, { centered: true, below: true });
  await editorFollow.fill("wrong");
  await page.getByRole("button", { name: "Grade interview answer" }).click();
  await page
    .getByText("Name the transaction boundary", { exact: false })
    .waitFor();
  await editorFollow.fill("provider error");
  await page.getByRole("button", { name: "Grade interview answer" }).click();
  await page.getByText("Grader unavailable. Retry.", { exact: true }).waitFor();
  assert.equal(await editorFollow.inputValue(), "provider error");
  await editorFollow.fill("correct answer");
  await page.getByRole("button", { name: "Grade interview answer" }).click();
  await page.getByText("Correct mechanism", { exact: false }).waitFor();
  const answer = page.getByText(/The job foreign key and required cutoff/);
  assert.equal(await answer.isVisible(), false);
  await page.getByText("Reveal sample answer", { exact: true }).click();
  await answer.waitFor();
  await page
    .locator("nav summary")
    .filter({ hasText: "Claim elapsed time once under concurrency" })
    .click();
  await page
    .locator("nav button")
    .filter({ hasText: "Race two distinct claim keys" })
    .click();
  await page
    .getByText("Under the Hood / Interview Defense", { exact: true })
    .waitFor();
  assert.match(
    await page.locator("[data-sprint-reference]").first().innerText(),
    /assertState\(27/,
  );
  await page
    .locator("nav summary")
    .filter({ hasText: "Recover a crashed reward worker" })
    .click();
  await page
    .locator("nav button")
    .filter({ hasText: "Prove a real worker crash" })
    .click();
  await page
    .getByText("Under the Hood / Interview Defense", { exact: true })
    .waitFor();
  assert.match(
    await page.locator("[data-sprint-reference]").first().innerText(),
    /os\.Exit\(99\)/,
  );
  await page
    .getByText("Under the Hood / Interview Defense", { exact: true })
    .click();
  const firstQuestion = page
    .getByText("Practice answer with AI", { exact: true })
    .first();
  await firstQuestion.click();
  const openFollow = page
    .locator("details[open]")
    .filter({ has: firstQuestion })
    .last();
  await openFollow.locator("textarea").fill("correct answer");
  await openFollow
    .getByRole("button", { name: "Grade interview answer" })
    .click();
  await openFollow.getByText("Correct mechanism", { exact: false }).waitFor();
  await chooseTrack(modules.filter({ hasText: /Go Backend$/ }));
  assert.equal(await page.locator("nav details").count(), 8);
  assert.equal(await page.locator("nav details button").count(), 104);
  const defense = page.getByText("Under the Hood / Interview Defense", {
    exact: true,
  });
  await defense.waitFor();
  for (const lesson of [
    "Local database service",
    "Required database secret",
    "Loopback publication",
    "TCP readiness check",
    "Wait for readiness",
  ]) {
    await page.locator("nav button").filter({ hasText: lesson }).click();
    await defense.waitFor();
    const panel = page.locator("details").filter({ has: defense }).last();
    assert.equal(await panel.getAttribute("open"), null);
    await defense.click();
    const reveal = panel
      .getByText("Reveal mechanics and model answer", { exact: true })
      .first();
    await reveal.waitFor();
    await reveal.click();
    await panel
      .getByText("Misconception trap", { exact: true })
      .first()
      .waitFor();
  }
  await chooseTrack(modules.first());
  await page
    .locator("nav summary")
    .filter({ hasText: "Persist a player in Postgres" })
    .click();
  await page
    .locator("nav button")
    .filter({ hasText: "Local database service" })
    .click();
  await defense.waitFor();
  await page.locator("nav details[open]").getByText("Unit Boss →").click();
  assert.equal(await defense.count(), 0);
  assert.equal(
    await page.getByText("Interview Follow-Up", { exact: true }).count(),
    0,
  );
  await chooseTrack(modules.filter({ hasText: "Python DSA" }));
  assert.equal(await page.locator("nav details").count(), 9);
  assert.equal(await page.locator("nav details button").count(), 72);
  await page
    .locator("nav summary")
    .filter({ hasText: "List, String & Hash Manipulation" })
    .click();
  await page
    .locator("nav button")
    .filter({ hasText: "Update a nested list cell" })
    .click();
  assert.equal(await heading.innerText(), "Update a nested list cell");

  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    for (let i = 0; i < 7; i++) {
      await chooseTrack(modules.nth(i));
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      assert.equal((await page.locator("tbody tr").count()) >= 2, true);
      await defense.waitFor();
      await defense.click();
      const reveal = page
        .getByText("Reveal mechanics and model answer", { exact: true })
        .first();
      await reveal.waitFor();
      await reveal.click();
      await page
        .getByText("Exact mechanics", { exact: true })
        .first()
        .waitFor();
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      await defense.click();
    }
    await chooseTrack(modules.first());
    await page.getByLabel("Drill 1").fill("mkdir -p internal/ledger");
    await page.getByLabel("Drill 1").press("Control+Enter");
    assert.match(await page.locator("output").first().innerText(), /Matches/);
    drills = [oldDrill];
    const openTree = () =>
      page
        .locator("nav")
        .getByText(/Package tree/)
        .click();
    await openTree();
    const next = page.getByText("Next Queued Drill →");
    const editor = page.getByLabel("Snowball answer");
    await page.getByText(/Only one saved here/).waitFor();
    assert(await next.isDisabled());
    await page.getByRole("button", { name: "Generate Batch (5)" }).click();
    await page.getByText("Ticket a", { exact: true }).waitFor();
    assert.equal(await page.locator(".batch-row button").count(), 5);
    const before = requests;
    await editor.fill("draft");
    await page.getByRole("button", { name: "Open drill 5" }).click();
    await page.getByText("Ticket e", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Open drill 1" }).click();
    assert.equal(await editor.inputValue(), "draft");
    assert.equal(requests, before);
    await page.getByRole("button", { name: "Submit for AI grading" }).click();
    const failure = page.locator("fieldset").getByRole("alert");
    await failure.waitFor();
    assert.match(await failure.innerText(), /No attempt or miss/);
    assert.equal(await editor.inputValue(), "draft");
    await editor.fill("corrected draft");
    await failure.waitFor({ state: "hidden" });
    for (const [i, name] of ["a", "b", "c", "d", "e"].entries()) {
      await page.getByText("Ticket " + name, { exact: true }).waitFor();
      await page.getByText(new RegExp("Drill " + (i + 1) + " of 5")).waitFor();
      await editor.fill("answer " + name);
      await editor.press("Control+Enter");
      await page
        .getByRole("button", { name: "Open drill " + (i + 1) + ", passed" })
        .waitFor();
      await page.getByText(/Graded by test\/scorer/).waitFor();
      if (i === 0) {
        await page.reload({ waitUntil: "networkidle" });
        await openTree();
        await page.getByText("Ticket b", { exact: true }).waitFor();
      } else if (i < 4) {
        const prior = requests;
        await next.click();
        await page
          .getByText("Ticket " + String.fromCharCode(98 + i), { exact: true })
          .waitFor();
        assert.equal(requests, prior);
      }
    }
    assert(await next.isDisabled());
    await page.getByRole("button", { name: "Open drill 1, passed" }).click();
    assert.equal(await editor.inputValue(), "answer a");
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    await page.getByText("Lock In Concept").click();
    await page.getByText("✓ Package tree").waitFor();
    await page.locator("nav details[open]").getByText("Unit Boss →").click();
    assert.equal(await heading.innerText(), "Unit Boss");
    await page.getByLabel("Your IDE Code").fill("sample");
    await page.getByLabel("Terminal / Test Output").fill("success");
    await page.getByText("Verify Boss Ticket").click();
    await page.getByText("Qualified", { exact: true }).waitFor();
    console.log(width, "passed");
  }
  if (process.env.FULL_CURRICULUM_SMOKE === "1") {
    const stepLabel = page.locator(".dsa-lesson-view > small").first();
    const next = page
      .locator(".dsa-lesson-view > button")
      .filter({ hasText: "Next ·" });
    let lessons = 0,
      bosses = 0;
    const httpLessons = new Set();
    for (let i = 0; i < (await modules.count()); i++) {
      await chooseTrack(modules.nth(i));
      while (true) {
        if ((await heading.innerText()) === "Unit Boss") {
          assert.equal(await defense.count(), 0);
          bosses++;
        } else {
          const name = await heading.innerText();
          assert.equal(await defense.count(), 1, name);
          if (name === "Exercise the real claim router with httptest") {
            assert.match(
              await page.locator("main pre").first().innerText(),
              /newClaimMux\(newClaimHandler/,
            );
            assert.equal(
              await page
                .locator("main")
                .getByRole("button", {
                  name: "Serve a method-specific HTTP route",
                  exact: true,
                })
                .count(),
              1,
            );
            assert.equal(
              await page
                .locator("main")
                .getByRole("button", {
                  name: "Validate, bound and apply a claim",
                  exact: true,
                })
                .count(),
              1,
            );
            httpLessons.add(name);
          } else if (
            name === "Wrap the existing server mux with request logging"
          ) {
            assert.match(
              await page.locator("main pre").first().innerText(),
              /next\.ServeHTTP/,
            );
            assert.equal(
              await page
                .locator("main")
                .getByRole("button", {
                  name: "Explicit HTTP server",
                  exact: true,
                })
                .count(),
              1,
            );
            httpLessons.add(name);
          }
          lessons++;
        }
        if ((await next.count()) === 0) break;
        const before = await stepLabel.textContent();
        await next.evaluate((button) => button.click());
        await page.waitForFunction(
          (label) =>
            document.querySelector(".dsa-lesson-view > small")?.textContent !==
            label,
          before,
        );
      }
    }
    assert.equal(httpLessons.size, 2);
    assert.equal(lessons, 367);
    assert.equal(bosses, 39);
    console.log(
      "Traversed",
      lessons,
      "lesson views and",
      bosses,
      "boss screens",
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
