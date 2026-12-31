import assert from "node:assert/strict";
import { chromium } from "playwright";
import { openOutline, openPythonPractice } from "./dsa-navigation.mjs";

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
try {
  for (const width of [1280, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 880 } });
    const errors = [];
    page.setDefaultTimeout(10000);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/api/auth/**", (route) =>
      route.fulfill({ json: null }),
    );
    await page.goto("http://127.0.0.1:3000/", { waitUntil: "networkidle" });
    const select = await openPythonPractice(page);
    const modes = page.getByRole("group", { name: "DSA modes" });
    assert.deepEqual(await modes.getByRole("button").allTextContents(), [
      "Concepts",
      "Python drills",
      "Practice problems",
    ]);
    assert.equal(
      await page.getByText(/interview (problem )?ladder/i).count(),
      0,
    );
    const draft = page.getByRole("textbox", { name: "Python editor" });
    const heading = page.locator(".dspractice h1");
    const solution = page.getByLabel("Runnable Python solution");
    const next = page.getByRole("button", { name: "Next problem" });
    const first = "Complete a prefix";
    const second = "Remove the outer layer";
    assert.equal(await select.inputValue(), first);
    assert.equal(await select.locator("option").count(), 11);
    assert.equal(await solution.isVisible(), false);
    await draft.fill("def solve(x):\n    return 3");
    await page.getByText("Hint", { exact: true }).click();
    await page.getByText("Python solution", { exact: true }).click();
    await solution.waitFor();
    await next.click();
    assert.equal(await heading.innerText(), second);
    assert.equal(await solution.isVisible(), false);
    assert.equal(await draft.inputValue(), "");
    await page.getByRole("button", { name: "Previous", exact: true }).click();
    assert.equal(await draft.inputValue(), "def solve(x):\n    return 3");
    await page.getByRole("button", { name: "Shuffle" }).click();
    assert.notEqual(await select.inputValue(), first);
    await select.selectOption({ index: 3 });
    await page.getByText("Reasoning and trace").click();
    await page.getByText("Python solution", { exact: true }).click();
    assert.ok((await page.locator(".dsa-lines li").count()) > 0);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    await select.selectOption(second);
    await draft.fill("# second draft");
    await page.reload({ waitUntil: "networkidle" });
    await openPythonPractice(page);
    assert.equal(await select.inputValue(), second);
    assert.equal(await draft.inputValue(), "# second draft");
    await modes.getByText("Python drills").click();
    await page.locator(".dsa-intro").waitFor();
    await modes.getByText("Concepts").click();
    await page.getByRole("button", { name: "Practice problems →" }).click();
    assert.equal(await draft.inputValue(), "# second draft");
    await openOutline(page);
    await page
      .getByRole("button", { name: "Search a rotated array", exact: true })
      .click();
    assert.equal(await select.locator("option").count(), 3);
    await page.getByRole("button", { name: "Next · Unit Boss →" }).click();
    await page
      .getByRole("heading", { name: "Unit Boss", exact: true })
      .waitFor();
    await page.getByRole("button", { name: "Wizard", exact: true }).click();
    await page.getByRole("button", { name: "Generate problem" }).waitFor();
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log(
    "DSA practice passed on desktop and mobile, including drafts, problem navigation, solutions and Unit Boss access.",
  );
} finally {
  await browser.close();
}
