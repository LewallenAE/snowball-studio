export async function openOutline(page) {
  const menu = page.locator(".course-toggle");
  if (
    (await menu.isVisible()) &&
    (await menu.getAttribute("aria-expanded")) === "false"
  ) {
    await menu.click();
  }
}

export async function openPythonPractice(page, twoSum = false) {
  await openOutline(page);
  await page.locator(".course-select").filter({ hasText: /^DSA/ }).click();
  if (twoSum) {
    await openOutline(page);
    const unit = page
      .locator(".course-sidebar nav details")
      .filter({ hasText: "List, String & Hash Manipulation" });
    await unit.locator("summary").click();
    await unit.getByRole("button", { name: "Two Sum", exact: true }).click();
  }
  await page
    .getByRole("group", { name: "DSA modes" })
    .getByRole("button", { name: "Practice problems" })
    .click();
  const chooser = page.getByLabel("Practice problem", { exact: true });
  await chooser.waitFor();
  if (twoSum) await chooser.selectOption("Two Sum · brute force");
  return chooser;
}
