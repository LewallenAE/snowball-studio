// Against npm run start: node --import tsx tests/levels-browser.mjs
import assert from "node:assert/strict";
import { chromium } from "playwright";
import tracks from "../src/content/tracks/index.ts";

function progressFor(...ids) {
  const units = tracks.modules
    .filter((track) => ids.includes(track.id))
    .flatMap((track) => track.units);
  return {
    locked: units.flatMap((u) => u.chunks.map((c) => c.id)),
    qualifiedBosses: units.map((u) => u.title),
  };
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 850 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  let saved = progressFor(0, 4);
  saved.locked = saved.locked.filter(
    (id) => id !== tracks.modules[0].units[0].chunks[0].id,
  );
  await page.route("**/api/auth/**", (route) =>
    route.fulfill({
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
  await page.route("**/api/practice", (route) => {
    const { action, chunk } = route.request().postDataJSON();
    if (action === "lock_in") saved.locked.push(chunk);
    return route.fulfill({
      json: { ...saved, drills: [], deficiencies: [], models: [] },
    });
  });

  await page.goto("http://127.0.0.1:3000/", { waitUntil: "networkidle" });
  const panel = page.getByRole("region", { name: "Progress and levels" });
  const bar = panel.getByRole("progressbar", {
    name: "Go Backend Sprint: Idle Engine progress",
  });
  const earned = panel.getByRole("list", { name: "Competency milestones" });
  await bar.waitFor();
  assert.equal(await bar.getAttribute("value"), "38");
  assert.equal(await earned.count(), 0);
  await page.getByRole("button", { name: "Lock In Concept" }).click();
  await earned
    .getByText("Backend Interview Toolkit", { exact: true })
    .waitFor();
  assert.equal(await bar.getAttribute("value"), "39");
  await earned.getByText("Go Backend Sprint Complete", { exact: true }).waitFor();
  assert.equal(
    await earned
      .getByText("Go Backend Portfolio Ready", { exact: true })
      .count(),
    0,
  );
  await page.reload({ waitUntil: "networkidle" });
  await earned
    .getByText("Backend Interview Toolkit", { exact: true })
    .waitFor();

  saved = progressFor(0, 3);
  await page.reload({ waitUntil: "networkidle" });
  await earned
    .getByText("Go Backend Portfolio Ready", { exact: true })
    .waitFor();
  assert.equal(
    await earned
      .getByText("Backend Interview Toolkit", { exact: true })
      .count(),
    0,
  );
  await panel.getByText("All levels and how to earn them").click();
  await panel
    .getByRole("list", { name: "Milestones to work toward" })
    .getByText("Motherfucking Wizard", { exact: true })
    .waitFor();

  saved = progressFor(...tracks.modules.map((track) => track.id));
  await page.reload({ waitUntil: "networkidle" });
  await earned.getByText("Motherfucking Wizard", { exact: true }).waitFor();
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Distinct paths, refresh, seven-level finish and mobile layout passed",
  );
} finally {
  await browser.close();
}
