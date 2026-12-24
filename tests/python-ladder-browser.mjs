import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ranks } from "../src/content/python-ladder.ts";

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
try {
  for (const width of [1280, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 880 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://127.0.0.1:3000/", { waitUntil: "networkidle" });
    await page
      .locator(".skill-tracks summary")
      .filter({ hasText: "Interview Preparation" })
      .click();
    await page
      .locator(".skill-tracks .skill-track")
      .filter({ hasText: "Python DSA" })
      .click();
    const lanes = page.getByRole("group", { name: "Python and DSA lanes" });
    const lab = lanes.getByRole("button", { name: "Manipulation Lab" });
    const ladder = lanes.getByRole("button", {
      name: "Interview Problem Ladder",
    });
    assert.equal(await lab.getAttribute("aria-pressed"), "true");
    await page
      .getByRole("heading", { name: "Ordered list construction" })
      .waitFor();
    await ladder.click();
    await page
      .getByRole("heading", { name: "Interview Problem Ladder" })
      .waitFor();
    assert.equal(
      await page.getByRole("navigation", { name: "Unit steps" }).count(),
      0,
    );
    const difficulty = page.getByRole("group", { name: "Problem difficulty" });
    assert.equal(await difficulty.getByRole("button").count(), ranks.length);
    for (const rank of ranks) {
      await difficulty.getByRole("button", { name: rank, exact: true }).click();
      assert.equal(
        await difficulty
          .getByRole("button", { name: rank, exact: true })
          .getAttribute("aria-pressed"),
        "true",
      );
      assert.equal(
        await page.getByRole("textbox", { name: /Try it first/ }).count(),
        1,
      );
      assert.equal(
        await page.getByLabel("Runnable Python solution").isVisible(),
        false,
      );
      await page
        .getByText("How to solve it · reasoning and trace", { exact: true })
        .click();
      await page.getByText("Trace:", { exact: true }).waitFor();
      await page
        .getByText("Python solution · line by line", { exact: true })
        .click();
      await page.getByLabel("Runnable Python solution").waitFor();
      assert.match(
        await page.getByLabel("Runnable Python solution").innerText(),
        /def solve/,
      );
      assert.ok((await page.locator(".dsa-lines li").count()) > 5);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        rank,
      );
    }
    await page.getByRole("button", { name: /FIFO queue and eviction/ }).click();
    await page
      .getByRole("heading", { name: "FIFO queue", exact: true })
      .waitFor();
    await ladder.click();
    await page
      .getByRole("heading", { name: /reconcile payment pairs/ })
      .waitFor();
    const select = page.getByRole("combobox", { name: "Problem family" });
    for (const name of [
      "Valid Parentheses & stacks",
      "Longest Substring & sliding windows",
    ]) {
      await select.selectOption({ label: name });
      assert.equal(
        await difficulty
          .getByRole("button", { name: "Tutorial", exact: true })
          .getAttribute("aria-pressed"),
        "true",
      );
      await difficulty
        .getByRole("button", { name: "Beginning", exact: true })
        .click();
      await page
        .getByText("Python solution · line by line", { exact: true })
        .click();
      await page.getByLabel("Runnable Python solution").waitFor();
    }
    await lab.click();
    await page
      .getByRole("heading", { name: "FIFO queue", exact: true })
      .waitFor();
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log(
    "Python lanes, 12 worked problems, reveal controls and prerequisite navigation verified at 1280px and 320px.",
  );
} finally {
  await browser.close();
}
