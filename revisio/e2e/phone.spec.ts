import { expect, type Page, test } from "@playwright/test";
import { color, consoleErrors, overflow, serveLongSheet } from "./support.ts";

const address = "/#/systemes/introduction";

test.use({ viewport: { width: 390, height: 844 } });

const bar = (page: Page) => page.locator(".bar");
const drawer = (page: Page) => page.locator(".drawer");
const openDrawer = (page: Page, at: string) =>
  bar(page).getByRole("button", { name: at }).click();
const previous = (page: Page) =>
  bar(page).getByLabel("Section précédente", { exact: true });
const next = (page: Page) =>
  bar(page).getByLabel("Section suivante", { exact: true });
const top = async (page: Page, selector: string) =>
  (await page.locator(selector).boundingBox())?.y;

test("goes through a whole sheet with the bar and the drawer", async ({
  page,
}) => {
  const errors = consoleErrors(page);
  await serveLongSheet(page, false);
  await page.goto(address);
  const count = page.locator(".count");
  await expect(count).toHaveText("Section 1 sur 3");
  await expect(page.locator(".rail nav")).toBeHidden();
  await expect(previous(page)).toBeDisabled();
  expect(await overflow(page)).toBe(0);

  await page.evaluate(() => window.scrollTo(0, 600));
  expect(await top(page, ".steps")).toBe(0);

  await next(page).click();
  await expect(count).toHaveText("Section 2 sur 3");
  expect(await overflow(page)).toBe(0);
  await next(page).click();
  await expect(count).toHaveText("Section 3 sur 3");
  await expect(next(page)).toBeDisabled();
  await previous(page).click();
  await expect(count).toHaveText("Section 2 sur 3");

  await openDrawer(page, "2 / 3");
  await expect(drawer(page)).toBeVisible();
  await expect
    .poll(async () => {
      const box = await drawer(page).boundingBox();
      return box && box.y + box.height;
    })
    .toBe(844);
  await page.keyboard.press("Escape");
  await expect(drawer(page)).toBeHidden();

  await openDrawer(page, "2 / 3");
  await drawer(page).getByRole("link", { name: "Deuxième" }).click();
  await expect(drawer(page)).toBeHidden();

  await openDrawer(page, "2 / 3");
  await drawer(page).getByRole("link", { name: "Troisième" }).click();
  await expect(drawer(page)).toBeHidden();
  await expect(count).toHaveText("Section 3 sur 3");

  // "Back" under an open drawer
  await openDrawer(page, "3 / 3");
  await page.goBack();
  await expect(count).toHaveText("Section 2 sur 3");
  await expect(drawer(page)).toBeHidden();
  expect(errors).toEqual([]);
});

test("outlines the drawer in its own text colour in dark", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await serveLongSheet(page, false);
  await page.goto(address);

  await openDrawer(page, "1 / 3");
  await page.keyboard.press("Tab");
  const focused = drawer(page).locator("a:focus-visible");
  await expect(focused).toHaveCSS("outline-color", color("field-ink-dark"));
});

test("outlines in white on the bar", async ({ page }) => {
  await serveLongSheet(page, false);
  await page.goto(`${address}/2`);
  await expect(previous(page)).toBeVisible();

  await page.locator(".next").focus();
  await page.keyboard.press("Tab");
  await expect(previous(page)).toBeFocused();
  await expect(previous(page)).toHaveCSS("outline-color", color("white"));
});

test("leaves Shift and an arrow to text selection", async ({ page }) => {
  await serveLongSheet(page, false);
  await page.goto(`${address}/2`);
  await expect(page.locator(".count")).toHaveText("Section 2 sur 3");

  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(page).toHaveURL(/introduction\/2$/);
});

test("stacks the table and the correction", async ({ page }) => {
  await page.goto(address);
  const rows = page.locator(".table tbody tr");
  const cells = rows.first().locator("td");
  await expect(cells.first()).toBeVisible();

  const first = await cells.nth(0).boundingBox();
  const second = await cells.nth(1).boundingBox();
  expect(first && second && first.y + first.height <= second.y).toBe(true);
  await expect(cells.first().locator(".head")).toHaveCount(0);
  const headers = await page.locator(".table th").allTextContents();
  await expect(cells.locator(".head")).toHaveText(headers.slice(1));
  await expect(cells.nth(1).locator(".head")).toBeVisible();
  // Still in the page, and read, though not seen
  const head = await page.locator(".table thead").boundingBox();
  expect(head?.width).toBe(1);
  await expect(page.getByRole("columnheader")).toHaveCount(headers.length);

  const said = await page.locator(".said").boundingBox();
  const fix = await page.locator(".fix").boundingBox();
  expect(said && fix && said.y + said.height <= fix.y).toBe(true);
  await expect(page.locator(".element").first()).toHaveCSS("font-size", "18px");
  expect(await overflow(page)).toBe(0);

  await page.setViewportSize({ width: 641, height: 844 });
  await expect(cells.nth(1).locator(".head")).toBeHidden();
  await expect(page.locator(".element").first()).toHaveCSS("font-size", "19px");
});

test("has no bar nor drawer without a sheet", async ({ page }) => {
  for (const [chapter, state] of [
    ["boucles", "à générer"],
    ["stocks", "échoué"],
    ["archetypes", "à régénérer"],
  ] as const) {
    await page.goto(`/#/systemes/${chapter}`);
    // The state differs per chapter: the previous screen cannot pass for it
    await expect(page.locator(".rail .support")).toHaveText([
      `Fiche : ${state}`,
      "Schémas : à générer",
      "QCM : à générer",
      "Cartes : à générer",
    ]);
    await expect(bar(page)).toHaveCount(0);
    await expect(drawer(page)).toHaveCount(0);
  }
});
