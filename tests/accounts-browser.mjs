import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
try {
  for (const width of [1280, 360]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    page.setDefaultTimeout(10000);
    const email = "first-learner@example.test";
    const failures = [];
    let active = null;
    let locked = [];
    page.on("pageerror", (e) => failures.push(e.message));
    await page.route("**/api/auth/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/get-session")) return route.fulfill({ json: active });
      if (path.endsWith("/send-verification-otp")) {
        assert.deepEqual(route.request().postDataJSON(), {
          email,
          type: "sign-in",
        });
        return route.fulfill({ json: { success: true } });
      }
      if (path.endsWith("/sign-in/email-otp")) {
        assert.deepEqual(route.request().postDataJSON(), {
          email,
          otp: "123456",
        });
        active = {
          session: {
            id: "test-session",
            userId: "learner-1",
            expiresAt: "2099-01-01T00:00:00.000Z",
          },
          user: { id: "learner-1", email, emailVerified: true },
        };
        return route.fulfill({
          json: { user: active.user, token: "test-token" },
        });
      }
      if (path.endsWith("/sign-out")) {
        active = null;
        return route.fulfill({ json: { success: true } });
      }
      return route.fulfill({ status: 404, json: {} });
    });
    await page.route("**/api/practice", (route) => {
      const { action, chunk } = route.request().postDataJSON();
      assert.ok(active);
      assert.ok(["state", "lock_in"].includes(action));
      if (action === "lock_in") locked = [chunk];
      return route.fulfill({
        json: {
          drills: [],
          qualifiedBosses: [],
          locked,
          deficiencies: [],
          canUseAI: false,
          progress: locked.includes(chunk) ? { locked_in: true } : null,
        },
      });
    });
    await page.goto("http://127.0.0.1:3000/", { waitUntil: "networkidle" });
    const header = page.locator("header");
    await header.getByText("Sign in / Create account", { exact: true }).click();
    await header
      .getByRole("textbox", { name: "Sign in with your email" })
      .fill(email);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    await header.getByRole("button", { name: "Email me a code" }).click();
    await header
      .getByRole("textbox", { name: /Enter the code/ })
      .fill("123456");
    await header.getByRole("button", { name: "Sign in", exact: true }).click();
    await header.getByText(email, { exact: true }).waitFor();
    await page.getByText(/Your progress is private to your account/).waitFor();
    assert.equal(
      await page.getByRole("button", { name: "Generate Batch (5)" }).count(),
      0,
    );
    const lock = page.getByRole("button", { name: "Lock In Concept" });
    await lock.click();
    await page.getByText(/Locked in ·/).waitFor();
    await page.reload({ waitUntil: "networkidle" });
    await page.getByText(/Locked in ·/).waitFor();
    await header.getByRole("button", { name: "Sign out" }).click();
    await header
      .getByText("Sign in / Create account", { exact: true })
      .waitFor();
    assert.deepEqual(failures, []);
    await page.close();
  }
  console.log(
    "Header signup, verification, saved guest progress and sign-out passed with fixtures at desktop and mobile widths.",
  );
} finally {
  await browser.close();
}
