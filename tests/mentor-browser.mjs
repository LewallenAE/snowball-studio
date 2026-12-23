import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
try {
  for (const width of [1280, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const questions = [];
    let failOnce = false;
    await page.route("**/api/mentor", (route) => {
      questions.push(route.request().postDataJSON());
      if (failOnce) {
        failOnce = false;
        return route.fulfill({ status: 503, json: { error: "Try again." } });
      }
      return route.fulfill({
        json: {
          answer: "The initializer runs first, then Go checks the condition.",
        },
      });
    });
    await page.goto("http://127.0.0.1:3000/");
    const steps = page.getByRole("navigation", { name: "Unit steps" });
    await steps
      .getByText("02 · Calculate offline rewards", { exact: true })
      .click();
    await steps
      .getByRole("button", { name: /Assert reward boundaries/ })
      .click();
    const editor = page.getByRole("textbox", { name: "Drill 1" });
    await editor.fill("draft survives mentor");
    const trigger = page.getByRole("button", {
      name: "Ask Mentor",
      exact: true,
    });
    await trigger.click();
    const panel = page.getByRole("dialog");
    await panel
      .getByRole("heading", { name: "Assert reward boundaries" })
      .waitFor();
    const input = panel.getByRole("textbox", { name: "Your question" });
    const ask = panel.getByRole("button", { name: "Ask", exact: true });
    await input.fill("What does the semicolon do?");
    failOnce = true;
    await ask.click();
    await panel.getByRole("alert").waitFor();
    assert.equal(await input.inputValue(), "What does the semicolon do?");
    await ask.click();
    const response =
      "The initializer runs first, then Go checks the condition.";
    await panel.getByText(response, { exact: true }).waitFor();
    assert.deepEqual(questions[1].target, {
      kind: "lesson",
      track: 0,
      chunk: "riTest",
    });
    assert.doesNotMatch(JSON.stringify(questions[1]), /draft survives mentor/);
    await input.fill("What if I need got later?");
    await ask.click();
    await panel.getByText(response, { exact: true }).nth(1).waitFor();
    assert.equal(questions[2].history[1].text, response);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "hidden" });
    assert.equal(
      await trigger.evaluate((el) => el === document.activeElement),
      true,
    );
    assert.equal(await editor.inputValue(), "draft survives mentor");
    await trigger.click();
    assert.equal(await panel.getByText(response, { exact: true }).count(), 2);
    await panel.getByRole("button", { name: "Close mentor" }).click();
    const python = page
      .locator("aside > button")
      .filter({ hasText: "Python & DSA" });
    await python.click();
    await page
      .getByRole("button", { name: "Interview Problem Ladder" })
      .click();
    await trigger.click();
    await panel
      .getByRole("heading", { name: "Two Sum · brute force" })
      .waitFor();
    await panel
      .getByRole("button", {
        name: "Give me a small hint without revealing the solution.",
      })
      .click();
    await panel.getByText(response, { exact: true }).waitFor();
    assert.deepEqual(questions[3].target, {
      kind: "problem",
      family: 0,
      level: 0,
    });
    assert.deepEqual(questions[3].history, []);
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log(
    "Mentor browser: desktop and mobile, retry, follow-up, Escape focus, draft preservation, and Python context pass.",
  );
} finally {
  await browser.close();
}
