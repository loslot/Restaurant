import { expect, test } from "@playwright/test";

test("mobile 390px: no horizontal overflow, burger menu works", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(2500);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.locator("#mobile-menu")).toBeVisible();
  await page.getByRole("button", { name: "Close menu" }).click();
  await expect(page.locator("#mobile-menu")).toBeHidden();
});
