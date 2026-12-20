import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.goto("http://127.0.0.1:3000/", { waitUntil: "networkidle" });
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 850 });
    for (let i = 0; i < 9; i++) {
      await page.locator("aside button").nth(i).click();
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
    }
    await page.locator("aside button").nth(3).click();
    await page.locator("select").selectOption("nested");
    await page.getByLabel("Drill 1").fill("grade = scores[1][2]");
    await page.getByText("Check syntax").first().click();
    assert.match(await page.locator("output").first().innerText(), /Matches/);
    console.log(width, "passed");
  }
} finally {
  await browser.close();
}
