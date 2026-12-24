import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
const url = process.env.STUDIO_TEST_URL ?? "http://127.0.0.1:3000/";
function within(viewport, bounds) {
  assert.ok(bounds.x >= 0 && bounds.y >= 0);
  assert.ok(bounds.x + bounds.width <= viewport.width + 0.25);
  assert.ok(bounds.y + bounds.height <= viewport.height + 0.25);
}
try {
  const desktop = { width: 1280, height: 900 };
  const page = await browser.newPage({ viewport: desktop });
  page.setDefaultTimeout(8000);
  await page.route("**/api/auth/**", (route) => route.fulfill({ json: null }));
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(url);
  const open = page.getByRole("button", { name: "Ask Mentor", exact: true });
  const panel = page.getByRole("dialog", { name: "Ask Mentor" });
  await open.click();
  const handle = panel.getByRole("button", { name: /Resize mentor window/ });
  const initial = await panel.boundingBox();
  const handleBox = await handle.boundingBox();
  const x = handleBox.x + handleBox.width / 2;
  const y = handleBox.y + handleBox.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 135, y - 100, { steps: 10 });
  await page.mouse.up();
  const resized = await panel.boundingBox();
  assert.equal(resized.width, initial.width + 135);
  assert.equal(resized.height, initial.height + 100);
  within(desktop, resized);

  await handle.press("ArrowRight");
  await handle.press("ArrowDown");
  const preferred = await panel.boundingBox();
  assert.equal(preferred.width, resized.width - 24);
  assert.equal(preferred.height, resized.height - 24);
  assert.deepEqual(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("snowball.mentor.size.v1")),
    ),
    { width: preferred.width, height: preferred.height },
  );

  await page.reload();
  await open.click();
  assert.deepEqual(await panel.boundingBox(), preferred);
  const smallDesktop = { width: 800, height: 490 };
  await page.setViewportSize(smallDesktop);
  await page.waitForFunction(() => {
    const box = document.querySelector(".mentor-panel").getBoundingClientRect();
    return box.bottom <= innerHeight && box.right <= innerWidth;
  });
  within(smallDesktop, await panel.boundingBox());
  await page.setViewportSize(desktop);
  await page.waitForFunction(
    ({ width, height }) => {
      const box = document
        .querySelector(".mentor-panel")
        .getBoundingClientRect();
      return box.width === width && box.height === height;
    },
    { width: preferred.width, height: preferred.height },
  );
  assert.deepEqual(errors, []);

  const mobile = { width: 390, height: 740 };
  const phone = await browser.newPage({ viewport: mobile, hasTouch: true });
  await phone.route("**/api/auth/**", (route) => route.fulfill({ json: null }));
  await phone.goto(url);
  await phone.getByRole("button", { name: "Ask Mentor", exact: true }).tap();
  const sheet = phone.getByRole("dialog", { name: "Ask Mentor" });
  const sheetBox = await sheet.boundingBox();
  assert.equal(sheetBox.x, 0);
  assert.equal(sheetBox.width, mobile.width);
  assert.ok(Math.abs(sheetBox.y + sheetBox.height - mobile.height) < 0.25);
  assert.equal(
    await sheet.getByRole("button", { name: /Resize mentor window/ }).count(),
    0,
  );
  within(mobile, sheetBox);
  console.log(
    "Mentor drag, keyboard resize, reload, viewport clamp, and mobile sheet passed.",
  );
} finally {
  await browser.close();
}
