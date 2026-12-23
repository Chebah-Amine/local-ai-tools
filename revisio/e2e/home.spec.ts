import { expect, test } from "@playwright/test";

test("shows the Revisio home page in French", async ({ page }) => {
  await page.goto("/");

  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page).toHaveTitle("Revisio");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Revisio");
});
