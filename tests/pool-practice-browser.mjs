import assert from "node:assert/strict";
import { chromium } from "playwright";

const expected = [
  "func OpenPool(ctx context.Context, url string) (*pgxpool.Pool, error) {",
  "\tpool, err := pgxpool.New(ctx, url)",
  "\tif err != nil { return nil, err }",
  "\tprobe, cancel := context.WithTimeout(ctx, 3*time.Second)",
  "\tdefer cancel()",
  "\tif err := pool.Ping(probe); err != nil { pool.Close(); return nil, err }",
  "\treturn pool, nil\n}",
];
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
    const unit = nav.locator("details").nth(2);
    await unit.locator("summary").click();
    await unit
      .getByRole("button", { name: /Open and probe one local pool/ })
      .click();
    const drill = page.getByRole("region", { name: "Open pool walkthrough" });
    const reference = drill.getByLabel("Full openPool implementation");
    await reference.waitFor();
    assert.equal(
      (await reference.textContent())
        .split("\n\n")
        .at(-1)
        .replace(/^    /gm, "\t"),
      expected.join("\n"),
    );
    assert.match(await reference.textContent(), /^package db[\s\S]*import/);
    await drill.getByText("Full implementation", { exact: true }).click();
    await reference.waitFor({ state: "hidden" });
    assert.equal(await drill.getByText("Locked", { exact: false }).count(), 6);
    for (let i = 0; i < 7; i++) {
      const editor = drill.getByRole("textbox", { name: `Step ${i + 1} code` });
      const check = drill.getByRole("button", { name: `Check step ${i + 1}` });
      assert.equal(await editor.inputValue(), "");
      assert.equal(await check.isDisabled(), true);
      assert.equal(
        (await drill.getByLabel("New code for this step").textContent()).trim(),
        expected[i].trim(),
      );
      if (i > 0) {
        await editor.fill(expected[i]);
        await check.click();
        await drill
          .getByRole("alert")
          .getByText(/including the earlier ones/)
          .waitFor();
      }
      await editor.fill(expected.slice(0, i + 1).join("\n"));
      if (i === 1) await editor.press("Control+Enter");
      else await check.click();
      assert.equal(await drill.getByRole("alert").count(), 0);
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
    }
    await drill
      .getByRole("status")
      .getByText(/All 7 steps complete/)
      .waitFor();
    await drill.getByRole("button", { name: "Start over" }).click();
    assert.equal(
      await drill.getByRole("textbox", { name: "Step 1 code" }).inputValue(),
      "",
    );
    assert.equal(await drill.getByText("Locked", { exact: false }).count(), 6);
    await unit.getByRole("button", { name: /Define a player record/ }).click();
    assert.equal(await drill.count(), 0);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(
      width + "px: reference, prefix checks, all seven steps and reset passed",
    );
  }
} finally {
  await browser.close();
}
