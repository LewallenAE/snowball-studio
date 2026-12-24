import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.STUDIO_URL ?? "http://127.0.0.1:3000/";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  if (process.env.STUDIO_URL) {
    // Route public production assets through Node fetch when Chromium can't
    // reach the host in the test environment. API mocks below still win.
    await page.route(new URL(base).origin + "/**", async (route) => {
      const response = await fetch(route.request().url());
      await route.fulfill({
        status: response.status,
        contentType: response.headers.get("content-type") ?? undefined,
        body: Buffer.from(await response.arrayBuffer()),
      });
    });
  }
  let user = "user-a";
  await page.route("**/api/auth/**", (route) =>
    route.fulfill({
      json: user
        ? {
            session: {
              id: "s",
              userId: user,
              expiresAt: "2099-01-01T00:00:00Z",
            },
            user: {
              id: user,
              email: user + "@example.test",
              emailVerified: true,
            },
          }
        : null,
    }),
  );
  let endGrade;
  const delayed = new Promise((resolve) => (endGrade = resolve));
  await page.route("**/api/practice", async (route) => {
    const { action } = route.request().postDataJSON();
    if (action === "follow_up") {
      await delayed;
      return route.fulfill({
        status: 503,
        json: { error: "Test: grader unavailable." },
      });
    }
    return route.fulfill({
      json: {
        progress: { reps_completed: 4, mistakes_count: 1 },
        qualifiedBosses: [],
        locked: [],
        models: [],
        deficiencies: [],
        drills: ["one", "two"].map((id) => ({
          id,
          prompt: "Sample drill " + id,
          batch_key: "a",
          passed: null,
        })),
      },
    });
  });

  const nav = page.getByRole("navigation", { name: "Unit steps" });
  const modules = page.locator("aside > button");
  const isolated = page.getByRole("textbox", { name: "Drill 1", exact: true });
  const firstUnit = () => nav.locator("details").first();
  const openPool = async () => {
    const unit = nav.locator("details").nth(2);
    const button = unit.getByRole("button", {
      name: /Open and probe one local pool/,
    });
    if (!(await button.isVisible())) await unit.locator("summary").click();
    await button.click();
  };
  const expectDraft = async (field, expected) => {
    await field.waitFor();
    // Wait for the browser's restored draft, not the server-rendered placeholder.
    await field.evaluate(
      (el, value) =>
        new Promise((resolve, reject) => {
          const start = Date.now();
          const check = () => {
            if (!el.disabled && el.value === value) resolve();
            else if (Date.now() - start > 3000)
              reject(Error("Unexpected draft: " + JSON.stringify(el.value)));
            else setTimeout(check, 20);
          };
          check();
        }),
      expected,
    );
  };

  await page.goto(base, { waitUntil: "networkidle" });
  assert.equal(await modules.count(), 7);
  for (let i = 0; i < 7; i++) {
    await modules.nth(i).click();
    await expectDraft(isolated, "");
    await isolated.fill("Track " + i + " draft");
  }
  await page.reload({ waitUntil: "networkidle" });
  for (let i = 0; i < 7; i++) {
    await modules.nth(i).click();
    await expectDraft(isolated, "Track " + i + " draft");
  }
  console.log(
    "All seven tracks preserve isolated drafts without sharing them.",
  );

  await modules.first().click();
  await openPool();
  const pool = page.getByRole("region", { name: "Open pool walkthrough" });
  const line1 = await pool.getByLabel("New code for this step").textContent();
  await pool.getByRole("textbox", { name: "Step 1 code" }).fill(line1);
  await pool.getByRole("button", { name: "Check step 1" }).click();
  const line2 = await pool.getByLabel("New code for this step").textContent();
  const prefix = line1 + "\n" + line2;
  const editor = pool.getByRole("textbox", { name: "Step 2 code" });
  await editor.fill(prefix);
  async function openFollowUp() {
    await page
      .getByText("Under the Hood / Interview Defense", { exact: true })
      .click();
    await page
      .getByText("Practice answer with AI", { exact: true })
      .first()
      .click();
    return page.getByRole("textbox", { name: /^Answer:/ }).first();
  }
  await (await openFollowUp()).fill("My follow-up answer");
  await page
    .getByRole("button", { name: "Grade interview answer" })
    .first()
    .click();
  await page.getByRole("button", { name: "Grading…" }).waitFor();
  await expectDraft(editor, prefix);
  endGrade();
  await page.getByText("Test: grader unavailable.").waitFor();
  await expectDraft(editor, prefix);
  await page.reload({ waitUntil: "networkidle" });
  await openPool();
  await expectDraft(editor, prefix);
  await expectDraft(await openFollowUp(), "My follow-up answer");
  await pool.getByRole("button", { name: "Check step 2" }).click();
  await expectDraft(pool.getByRole("textbox", { name: "Step 3 code" }), "");
  console.log(
    "OpenPool step, prefix and AI follow-up answer survive a delayed failure and refresh.",
  );

  await modules.nth(3).click();
  await page.getByRole("button", { name: "Open drill 2" }).click();
  await page.getByLabel("Snowball answer").fill("unfinished drill 2");
  await page.getByLabel("Explain It Out Loud").fill("an explanation");
  await modules.first().click();
  await modules.nth(3).click();
  await page.getByText("Sample drill two", { exact: true }).waitFor();
  await expectDraft(page.getByLabel("Snowball answer"), "unfinished drill 2");
  await expectDraft(page.getByLabel("Explain It Out Loud"), "an explanation");
  const openBoss = () =>
    firstUnit()
      .getByRole("button", { name: /Unit Boss/ })
      .click();
  await openBoss();
  await page.getByLabel("Your IDE Code").fill("boss code draft");
  await page.getByLabel("Terminal / Test Output").fill("boss terminal draft");
  await page.reload({ waitUntil: "networkidle" });
  await modules.nth(3).click();
  await expectDraft(page.getByLabel("Snowball answer"), "unfinished drill 2");
  await openBoss();
  await expectDraft(page.getByLabel("Your IDE Code"), "boss code draft");
  await expectDraft(
    page.getByLabel("Terminal / Test Output"),
    "boss terminal draft",
  );

  const openLadder = async () => {
    await modules.filter({ hasText: "Python & DSA" }).click();
    await page
      .getByRole("button", { name: "Interview Problem Ladder" })
      .click();
  };
  await openLadder();
  const python = page.getByRole("textbox", { name: /Try it first/ });
  await python.fill("def solve(a, b):\n    return []");
  await page.getByRole("button", { name: "Beginning", exact: true }).click();
  await expectDraft(python, "");
  await page.getByRole("button", { name: "Tutorial", exact: true }).click();
  await expectDraft(python, "def solve(a, b):\n    return []");
  await page.reload({ waitUntil: "networkidle" });
  await openLadder();
  await expectDraft(python, "def solve(a, b):\n    return []");

  await page.getByRole("button", { name: "Ask Mentor", exact: true }).click();
  const question = page.getByLabel("Your question");
  await question.fill("An unsent question");
  await page.getByRole("button", { name: "Close mentor" }).click();
  await page.getByRole("button", { name: "Ask Mentor", exact: true }).click();
  await expectDraft(question, "An unsent question");

  user = "user-b";
  await page.reload({ waitUntil: "networkidle" });
  await expectDraft(isolated, "");
  await modules.nth(3).click();
  await expectDraft(page.getByLabel("Snowball answer"), "");
  await openBoss();
  await expectDraft(page.getByLabel("Your IDE Code"), "");
  await openLadder();
  await expectDraft(python, "");
  user = null;
  await page.reload({ waitUntil: "networkidle" });
  await expectDraft(isolated, "");
  await isolated.fill("guest only");
  await page.reload({ waitUntil: "networkidle" });
  await expectDraft(isolated, "guest only");
  user = "user-a";
  await page.reload({ waitUntil: "networkidle" });
  await expectDraft(isolated, "Track 0 draft");
  assert.deepEqual(errors, []);
  console.log(
    "Private drill, boss, Python and unsent Mentor drafts restore; account and guest drafts are separate.",
  );
} finally {
  await browser.close();
}
