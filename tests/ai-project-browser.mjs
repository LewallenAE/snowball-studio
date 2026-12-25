import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.STUDIO_URL ?? "http://127.0.0.1:3000/";
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
try {
  for (const viewport of [{ width: 1350, height: 900 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport, acceptDownloads: true });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", {name: /Applied AI & Post-Training/}).click();
    await page.getByRole("button",{name:"Local Workbook",exact:true}).click();
    const lane = page.getByRole("region", {name: "RL Environment and Eval Engineering core lane"});
    await lane.getByRole("heading", {name: /Core lane/}).waitFor();
    assert.equal(await lane.locator("details").count(), 4);
    const candidateDownload = page.waitForEvent("download");
    await lane.getByRole("link", {name: "Download the blind agent task"}).click();
    assert.equal((await candidateDownload).suggestedFilename(), "candidate.zip");
    const drills = await page.request.get(new URL("/caisson/eval-drills.md", base).href);
    assert.equal(drills.status(), 200);
    assert.match(await drills.text(), /Pin the comparison and rerun/);

    const panel = page.locator("details").filter({
      has: page.getByText(/Caisson Build Path/, { exact: false }),
    }).filter({ has: page.getByRole("link", { name: "Download complete local starter" }) });
    const firstProject = panel.first();
    await firstProject.getByText(/Reproduce the package/).waitFor();
    await firstProject.getByText(/uv sync --locked/).waitFor();
    const download = page.waitForEvent("download");
    await firstProject.getByRole("link", { name: "Download complete local starter" }).click();
    assert.equal((await download).suggestedFilename(), "starter.zip");
    const guide = await page.request.get(new URL("/caisson/build-guide.md", base).href);
    assert.equal(guide.status(), 200);
    assert.match(await guide.text(), /resume, and compare/);

    await page.getByRole("button",{name:"Legacy Units",exact:true}).click();
    const nav = page.getByRole("navigation", { name: "Unit steps" });
    const titles = [
      ["Caisson Reproducible Container", /locked, non-editable install/],
      ["Deterministic Verifier Contracts", /Oracle action per fixture/],
      ["Isolated Container Sandboxing", /cancellation regression/],
      ["Deterministic RLVR & Async Evaluation", /replacement attempt published exactly one/],
      ["Judge Reliability & Reward Hacking", /judge abstaining/],
      ["Post-Training Data & Loss Primitives", /policy weights actually changed/],
    ];
    for (const [title, criterion] of titles) {
      const unit = nav.locator("details").filter({ hasText: title });
      if ((await unit.getAttribute("open")) === null) await unit.getByText(title, {exact:true}).click();
      await unit.getByRole("button", {name:/Unit Boss/}).click();
      const rubric = page.getByRole("list", {name:"Boss acceptance criteria"});
      await rubric.getByText(criterion).waitFor();
      assert.ok(await rubric.getByRole("button").count() > 0, title);

    }
    assert.equal(await lane.count(),0);
    await page.getByRole("button", {name:/Go Backend Sprint: Idle Engine/}).click();
    assert.equal(await page.getByText(/Caisson Build Path/).count(), 0);
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("Caisson project, ZIP, guide and six Boss rubrics pass on desktop and mobile.");
} finally {
  await browser.close();
}
