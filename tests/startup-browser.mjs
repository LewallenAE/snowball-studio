import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: process.env.CHROME_BIN });
try {
  const p = await b.newPage();
  p.setDefaultTimeout(4000);
  await p.goto("http://127.0.0.1:3000/review", { waitUntil: "networkidle" });
  for (const width of [320, 390, 1280]) {
    await p.setViewportSize({ width, height: 810 });
    for (let i = 0; i < 11; i++) {
      await p.locator("aside button").nth(i).click();
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      assert(
        await p.evaluate(() =>
          [...document.querySelectorAll("header *")].every(
            (n) => n.getBoundingClientRect().right <= innerWidth,
          ),
        ),
      );
    }
  }
  await p.locator("aside button").first().click();
  for (let i = 0; i < 11; i++)
    await p.getByText("Lock in and continue", { exact: false }).click();
  for (let i = 0; i < 5; i++) {
    await p.getByLabel("Implementation").fill("test");
    await p.getByText("Compare with the worked solution").click();
    await p.getByText("Mark reviewed").click();
  }
  await p.getByText("Open boss incident").click();
  assert(await p.getByLabel("IDE Code").isVisible());
  assert(await p.getByLabel("Terminal / Test Output").isVisible());
  console.log("11 cards, 3 widths, 5 tickets and boss fields passed");
} finally {
  await b.close();
}
