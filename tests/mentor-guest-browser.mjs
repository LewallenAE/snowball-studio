import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 780 },
    hasTouch: true,
  });
  page.setDefaultTimeout(8000);
  await page.route("**/api/auth/**", (r) => r.fulfill({ json: null }));
  let mentorRequests = 0;
  await page.route("**/api/mentor**", (r) => {
    mentorRequests++;
    return r.abort();
  });
  await page.goto("http://127.0.0.1:3000/");
  const nav = page.getByRole("navigation", { name: "Unit steps" });
  const open = page.getByRole("button", { name: "Ask Mentor", exact: true });
  const panel = page.getByRole("dialog", { name: "Ask Mentor" });
  const close = panel.getByRole("button", { name: "Close mentor" });
  const save = panel.getByRole("button", { name: "Save question" });
  const input = panel.getByRole("textbox", { name: "Your question" });
  const transcript = panel.getByRole("log");
  const select = panel.getByRole("combobox", { name: "Chats for this ticket" });
  const setTicket = async (ticket, lesson) => {
    const group = nav
      .locator("details")
      .filter({ has: page.locator("summary").getByText(ticket) });
    if (!(await group.evaluate((e) => e.open)))
      await group.locator("summary").click();
    await group.getByRole("button", { name: lesson }).click();
  };

  await open.click();
  await input.fill("What belongs in the first module?");
  await save.click();
  await transcript
    .getByText("What belongs in the first module?", { exact: true })
    .waitFor();

  await close.click();
  await setTicket(/Calculate offline rewards/, /Clamp and calculate a reward/);
  await open.click();
  assert.equal(await select.locator("option").count(), 1);
  await input.fill("Why is there a cap?");
  await save.click();
  await transcript.getByText("Why is there a cap?", { exact: true }).waitFor();
  await panel.getByRole("button", { name: "+ New chat" }).click();
  await input.fill("Why handle negative time?");
  await save.click();
  await transcript
    .getByText("Why handle negative time?", { exact: true })
    .waitFor();

  await page.reload();
  await page
    .getByRole("heading", { name: "Clamp and calculate a reward" })
    .waitFor();
  await open.click();
  await transcript
    .getByText("Why handle negative time?", { exact: true })
    .waitFor();
  await select.selectOption({ label: "Why is there a cap?" });
  await transcript.getByText("Why is there a cap?", { exact: true }).waitFor();
  await close.click();
  await setTicket(/Boot a runnable Go repo/, /Run a Go entry point/);
  await open.click();
  await transcript
    .getByText("What belongs in the first module?", { exact: true })
    .waitFor();
  assert.equal(
    await transcript.getByText("Why is there a cap?", { exact: true }).count(),
    0,
  );

  await close.click();
  await setTicket(/Calculate offline rewards/, /Assert reward boundaries/);
  await open.click();
  await transcript.getByText("Why is there a cap?", { exact: true }).waitFor();
  await panel.getByRole("button", { name: "Delete chat" }).click();
  await panel.getByRole("button", { name: "Confirm delete" }).click();
  await transcript
    .getByText("Why handle negative time?", { exact: true })
    .waitFor();
  assert.equal(mentorRequests, 0);
  console.log(
    "Guest chats survive reload, separate tickets, share context within a ticket, and support deletion without hosted calls.",
  );
} finally {
  await browser.close();
}
