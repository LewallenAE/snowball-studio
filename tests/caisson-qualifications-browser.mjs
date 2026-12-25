import assert from "node:assert/strict";
import { chromium } from "playwright";
import { caissonPilots } from "../src/content/caisson-qualifications.ts";
import { CaissonError } from "../src/lib/caisson.ts";
import { handleCaisson } from "../src/lib/caisson-http.ts";

// Run against a dev or production build:
// STUDIO_URL=http://127.0.0.1:3000 node --import tsx tests/caisson-qualifications-browser.mjs
const base = new URL(process.env.STUDIO_URL || "http://127.0.0.1:3000");
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
const viewportSizes = [
  { width: 1340, height: 900 },
  { width: 390, height: 844 },
];
const routeName = "Caisson qualification lane";
const chooseTrack = (page) =>
  page.getByRole("button", { name: /Applied AI & Post-Training/ }).click();

async function demoMode() {
  for (const viewport of viewportSizes) {
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    try {
      await page.goto(base.href);
      await chooseTrack(page);
      const panel = page.getByRole("region", { name: routeName });
      const demo = panel.getByRole("heading", { name: /Q01/ });
      await demo.waitFor();
      await page.waitForURL("**/#caisson-Q01");
      await panel
        .locator("summary")
        .filter({ hasText: "Qualification roadmap" })
        .click();
      assert.equal(await panel.locator("ol button").count(), 12);
      assert.ok(
        await panel.getByRole("button", { name: /Q02.+Locked/ }).isDisabled(),
      );
      assert.ok(
        await panel.getByRole("button", { name: /Q12.+Locked/ }).isDisabled(),
      );
      await panel.getByRole("button", { name: "Next demo" }).click();
      assert.ok(
        await panel.getByRole("button", { name: "Previous demo" }).isVisible(),
      );
      await page.reload();
      await demo.waitFor();
      await page.waitForURL("**/#caisson-Q01");
      await page.goto(new URL("/#caisson-Q02", base).href);
      await page.reload();
      await demo.waitFor();
      const q2 = await page.request.get(
        new URL("/api/caisson?q=Q02", base).href,
      );
      assert.equal(q2.status(), 423);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
        true,
      );
      await page
        .getByRole("button", { name: /Go Backend Sprint: Idle Engine/ })
        .click();
      assert.equal(await panel.count(), 0);
      assert.equal(new URL(page.url()).hash, "");
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
    }
  }
}

async function accountFlow() {
  const page = await browser.newPage({ viewport: viewportSizes[0] });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let persisted = {};
  // Exercise the real server request handler and grading path, without requiring
  // preview credentials or sending learner text to a live LLM.
  const service = {
    account: async () => ({ subject: "browser-student", canUseAI: true }),
    load: async () => persisted,
    save: async (_subject, id, version, state) => {
      if ((persisted[id]?.version ?? 0) !== version)
        throw new CaissonError("Stale", 409);
      persisted = { ...persisted, [id]: state };
      return persisted;
    },
    grade: async ({ fixture }) => ({
      inScope: true,
      hits: fixture.rubric.map(({ id }) => id),
    }),
  };
  const getCurrent = async () => {
    const id = new URL(page.url()).hash.slice(-3) || "Q01";
    const response = await handleCaisson(
      new Request(new URL("/api/caisson?q=" + id, base)),
      service,
    );
    return (await response.json()).session;
  };
  try {
    await page.route("**/api/caisson**", async (route) => {
      const req = route.request();
      const response = await handleCaisson(
        new Request(req.url(), {
          method: req.method(),
          headers: { ...req.headers(), origin: new URL(req.url()).origin },
          body: req.postData() ?? undefined,
        }),
        service,
      );
      await route.fulfill({
        status: response.status,
        contentType: "application/json",
        body: await response.text(),
      });
    });
    await page.goto(new URL("/#caisson-Q01", base).href);
    const panel = page.getByRole("region", { name: routeName });
    const nextDemo = panel.getByRole("button", { name: "Next demo" });
    await nextDemo.waitFor();
    for (let index = 1; index < caissonPilots.Q01.demo.length; index += 1)
      await nextDemo.click();
    await panel.getByRole("button", { name: "Start guided reps" }).click();
    const submit = panel.getByRole("button", { name: "Submit rep" });
    await submit.waitFor();
    const transcript = panel.getByRole("log", {
      name: "Qualification transcript",
    });
    await panel
      .getByRole("button", { name: /Ask for an in-scope hint/ })
      .click();
    await transcript.getByText("Request a hint.").waitFor();
    const fixture = (await getCurrent()).fixture;
    await panel.getByRole("radio", { name: "FAIL", exact: true }).check();
    await panel.getByRole("checkbox").first().check();
    await panel
      .getByRole("textbox")
      .fill(
        "Wrong on purpose: no completed report cannot establish the task verdict.",
      );
    await submit.click();
    await panel.getByText(/1 weak spot/).waitFor();
    await page.reload();
    await panel.getByText(/1 weak spot/).waitFor();
    await transcript.getByText("Request a hint.").waitFor();
    assert.ok(await panel.getByRole("textbox").isVisible());
    assert.notEqual((await getCurrent()).version, 0);
    assert.ok(fixture.id);
    for (
      let i = 0;
      i <
      caissonPilots.Q01.guided.length +
        caissonPilots.Q01.cold.length +
        caissonPilots.Q01.qualify.length;
      i += 1
    ) {
      const state = await getCurrent();
      const selected = caissonPilots.Q01[state.stage].find(
        (trip) => trip.id === state.fixture.id,
      );
      await panel
        .getByRole("heading", { name: selected.title, exact: true })
        .waitFor();
      await panel
        .getByRole("radio", { name: selected.expectedVerdict, exact: true })
        .check();
      for (const item of selected.requiredEvidence)
        await panel.getByRole("checkbox", { name: item, exact: true }).check();
      await panel
        .getByRole("textbox")
        .fill(
          "I am defending the selected verdict using the decisive evidence in this completed report.",
        );
      const result = page.waitForResponse(
        (response) =>
          response.url().includes("/api/caisson") &&
          response.request().method() === "POST",
      );
      await submit.click();
      assert.equal((await result).status(), 200);
      await page.waitForFunction(
        (expected) =>
          document.querySelector(
            '[aria-label="Qualification stages"] li[aria-current="step"]',
          ) &&
          document
            .querySelector('[aria-label="Qualification transcript"]')
            .textContent.includes(expected),
        selected.feedback,
      );
    }
    await panel
      .getByRole("heading", { name: "Qualification passed" })
      .waitFor();
    await panel.getByRole("button", { name: /Start Q02/ }).click();
    await panel.getByRole("heading", { name: /Q02/ }).waitFor();
    await page.waitForURL("**/#caisson-Q02");
    assert.equal(await transcript.count(), 0);
    await page.reload();
    await panel.getByRole("heading", { name: /Q02/ }).waitFor();
    assert.equal(await transcript.count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

try {
  await demoMode();
  await accountFlow();
  console.log(
    "Caisson pilot UI passed desktop/mobile, locked links, isolated account transcript, hint, wrong rep, qualification, and reload (signed-in storage/AI simulated).",
  );
} finally {
  await browser.close();
}
