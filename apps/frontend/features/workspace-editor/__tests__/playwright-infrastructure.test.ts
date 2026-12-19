import { test, expect } from "@playwright/test";

test("playwright can open a local page", async ({ page }) => {
  // Use a data URL to avoid needing a running server
  await page.goto("data:text/html,<html><body><h1 data-testid='title'>Playwright Works</h1></body></html>");
  const title = page.locator("[data-testid='title']");
  await expect(title).toHaveText("Playwright Works");
});
