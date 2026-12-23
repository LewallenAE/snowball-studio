import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
try {
  for (const width of [1280, 360]) {
    const context = await browser.newContext({
      viewport: { width, height: 800 },
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const email = "first-learner@example.test";
    const failures = [];
    let active = null;
    let sends = 0;
    let locked = [];
    page.on("pageerror", (e) => failures.push(e.message));
    await page.route("**/api/auth/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/get-session")) return route.fulfill({ json: active });
      if (path.endsWith("/send-verification-otp")) {
        sends++;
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
    const codeInput = header.getByRole("textbox", { name: /Enter the code/ });
    await codeInput.fill("123");
    const inbox = await context.newPage();
    await inbox.goto("about:blank");
    await inbox.bringToFront();
    // Advance past the auth client's focus-refetch cooldown without sleeping.
    await page.clock.setFixedTime(new Date(Date.now() + 10_000));
    const refreshed = page.waitForResponse((response) =>
      new URL(response.url()).pathname.endsWith("/get-session"),
    );
    await page.bringToFront();
    await page.evaluate(() => {
      document.dispatchEvent(new Event("visibilitychange"));
      window.dispatchEvent(new Event("focus"));
    });
    assert.ok((await refreshed).ok());
    await codeInput.waitFor();
    assert.equal(await codeInput.inputValue(), "123");
    await inbox.close();

    // A tab discarded by the browser may reload when the learner switches back.
    await page.reload({ waitUntil: "networkidle" });
    await codeInput.waitFor();
    assert.equal(await codeInput.inputValue(), "");
    await codeInput.fill("123456");
    assert.equal(sends, 1, "Returning to the form must not send another code");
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
    assert.equal(await codeInput.count(), 0);
    assert.equal(
      await page.evaluate(() =>
        sessionStorage.getItem("snowball-studio:pending-sign-in-email"),
      ),
      null,
    );
    assert.deepEqual(failures, []);
    await context.close();
  }
  console.log(
    "Signup survived tab switching and reload without a second email. Verification, saved progress and sign-out passed at desktop and mobile widths.",
  );
} finally {
  await browser.close();
}
