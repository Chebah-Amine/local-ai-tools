import { expect, type Page, test } from "@playwright/test";
import {
  color,
  consoleErrors,
  element,
  overflow,
  serveLongSheet,
} from "./support.ts";

const address = "/#/systemes/introduction";
const title = (page: Page) => page.getByRole("heading", { level: 2 });
const scrolled = (page: Page) => page.evaluate(() => window.scrollY);
const toBottom = (page: Page) =>
  page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

test("shows one section per address", async ({ page }) => {
  await serveLongSheet(page, false);

  // Neighbours differ, so that no screen left over satisfies the next address
  for (const [suffix, expected] of [
    ["", "Première\u00a0: les flux"],
    ["/2", "Deuxième"],
    ["/0", "Première\u00a0: les flux"],
    ["/99", "Troisième"],
    ["/x", "Première\u00a0: les flux"],
    ["/99", "Troisième"],
  ] as const) {
    await page.goto(`${address}${suffix}`);
    // A view transition shows the section after "goto" returns: retried, and
    // on textContent because toHaveText would not tell the no-break space
    await expect.poll(() => title(page).textContent()).toBe(expected);
    await expect(title(page)).toHaveCount(1);
  }
  await expect(page.getByText("Section 3 sur 3")).toBeVisible();
});

test("returns with Back and opens every address at the top", async ({
  page,
}) => {
  await serveLongSheet(page, false);
  await page.goto(address);
  await expect(page.locator(".count")).toHaveText("Section 1 sur 3");

  await toBottom(page);
  expect(await scrolled(page)).toBeGreaterThan(0);
  await page.getByRole("link", { name: "Section suivante" }).click();
  await expect(title(page)).toHaveText("Deuxième");
  expect(await scrolled(page)).toBe(0);

  await page.goBack();
  await expect(page.locator(".count")).toHaveText("Section 1 sur 3");
  expect(await scrolled(page)).toBe(0);
});

test("leads through the sections to the next chapter by click", async ({
  page,
}) => {
  await serveLongSheet(page, true);
  await page.goto(address);
  const rail = page.getByRole("navigation", { name: "Sections" });
  const current = rail.locator("[aria-current=step]");
  await expect(current).toHaveText("Première\u00a0: les flux");
  await expect(page.locator(".step.on")).toHaveCount(1);

  await rail.getByRole("link", { name: "Troisième" }).click();
  await expect(current).toHaveText("Troisième");
  await expect(page.locator(".step.on")).toHaveCount(3);
  await expect(page.locator(".sources")).toHaveText(["Source : diapo 1"]);

  const card = page.locator(".next");
  await expect(card).toContainText("Chapitre suivant");
  await expect(card).toHaveCSS("background-color", color("chapter-2"));
  await card.click();
  await expect(page).toHaveURL(/#\/systemes\/boucles$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Boucles");
  await expect(page.locator(".rail")).toHaveCSS(
    "background-color",
    color("chapter-2"),
  );
});

test("leads through the sections by keyboard", async ({ page }) => {
  await serveLongSheet(page, true);
  await page.goto(address);
  const count = page.locator(".count");
  await expect(count).toHaveText("Section 1 sur 3");

  await page.keyboard.press("ArrowLeft");
  for (const modifier of ["Alt", "Control", "Meta"]) {
    await page.keyboard.press(`${modifier}+ArrowRight`);
  }
  await expect(page).toHaveURL(/introduction$/);

  await page.keyboard.press("ArrowRight");
  await expect(count).toHaveText("Section 2 sur 3");
  await expect(page.locator(".sources")).toHaveCount(3);
  await page.getByRole("region", { name: "Tableau" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/introduction\/2$/);

  await page.locator(".count").click();
  await page.keyboard.press("ArrowRight");
  await expect(count).toHaveText("Section 3 sur 3");
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/introduction\/3$/);
  await page.keyboard.press("ArrowLeft");
  await expect(count).toHaveText("Section 2 sur 3");
  await page.keyboard.press("ArrowRight");
  await expect(count).toHaveText("Section 3 sur 3");

  // To the next chapter with Tab then Enter
  const card = page.locator(".next");
  for (let presses = 0; presses < 10; presses += 1) {
    await page.keyboard.press("Tab");
    if (await card.evaluate((node) => node === document.activeElement)) break;
  }
  await expect(card).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/systemes\/boucles$/);
});

test("draws the elements in the colour of the chapter", async ({ page }) => {
  const errors = consoleErrors(page);
  await serveLongSheet(page, false);
  await page.goto(`${address}/2`);

  for (const selector of [".rail", ".step.on >> nth=0", "th >> nth=0"]) {
    await expect(page.locator(selector)).toHaveCSS(
      "background-color",
      color("chapter-1"),
    );
  }
  expect(
    await page
      .locator(".element li")
      .evaluate((node) => getComputedStyle(node, "::before").backgroundColor),
  ).toBe(color("chapter-1"));
  await expect(page.locator(".formula code")).toHaveText("\\frac{");
  expect(await page.locator("th code").textContent()).toBe("a : b");
  await expect(page.locator(".steps")).toHaveAttribute("aria-hidden", "true");
  await expect(page.locator("svg:not([aria-hidden=true])")).toHaveCount(0);

  const link = page.locator(".rail .back");
  await link.focus();
  await page.keyboard.press("Tab");
  await expect(page.locator(".rail li a").first()).toHaveCSS(
    "outline-color",
    color("field-ink"),
  );
  // Light "ink" equals "field-ink": only the dark theme tells them apart
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator(".rail li a").first()).toHaveCSS(
    "outline-color",
    color("field-ink-dark"),
  );
  await page.waitForLoadState("networkidle");
  expect(errors).toEqual([]);
});

test("keeps punctuation with its word", async ({ page }) => {
  await serveLongSheet(page, false);
  await page.goto(address);

  expect(await page.locator(".element p").first().textContent()).toBe(
    "Texte 0\u00a0: «\u00a0un flux\u00a0»\u00a0!",
  );
});

test("ends a chapter whose next one has no sheet, without error", async ({
  page,
}) => {
  const errors = consoleErrors(page);
  await page.goto(address);

  // After the quiz card
  const card = page.locator(".next").last();
  await expect(card).toContainText("Fin du chapitre");
  await page.waitForLoadState("networkidle");
  expect(errors).toEqual([]);

  await card.click();
  await expect(page).toHaveURL(/#\/systemes$/);
});

test("ends a chapter whose next one cannot be read", async ({ page }) => {
  await page.route("**/content/systemes/boucles/**", (route) => route.abort());
  await page.goto(address);

  await expect(page.locator(".next").last()).toContainText(
    "Retour aux chapitres",
  );
});

test("shows the rail alone without a sheet", async ({ page }) => {
  for (const [chapter, state] of [
    ["boucles", "à générer"],
    ["stocks", "échoué"],
    ["archetypes", "à régénérer"],
  ] as const) {
    await page.goto(`/#/systemes/${chapter}`);
    await expect(page.locator(".rail .support")).toHaveText([
      `Fiche : ${state}`,
      "Schémas : à générer",
      "QCM : à générer",
      "Cartes : à générer",
    ]);
    await expect(page.locator(".rail nav")).toHaveCount(0);
    await expect(page.getByRole("main")).toBeEmpty();
    // Red is kept for the tiles: it lacks contrast on a chapter colour
    await expect(page.locator(".rail .support b").first()).toHaveCSS(
      "color",
      color("field-ink"),
    );
  }
});

test("keeps the current entry in view in a long list", async ({ page }) => {
  const sections = Array.from({ length: 40 }, (_, index) => ({
    title: `Partie ${index + 1}`,
    elements: [element(`e${index}`, { kind: "paragraph", text: "Texte." })],
  }));
  await page.route("**/content/systemes/introduction/notes.json*", (route) =>
    route.fulfill({ json: { formatVersion: 1, sections } }),
  );
  await page.goto(`${address}/30`);

  await expect(page.locator(".rail [aria-current=step]")).toBeInViewport();
  expect(await scrolled(page)).toBe(0);
});

test("puts the rail above the section on a narrow window", async ({ page }) => {
  await serveLongSheet(page, false);
  for (const width of [899, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(address);
    await expect(page.locator(".count")).toBeVisible();

    const rail = await page.locator(".rail").boundingBox();
    const main = await page.getByRole("main").boundingBox();
    expect(rail && main && rail.y + rail.height <= main.y).toBe(true);
    await expect(
      page.getByRole("navigation", { name: "Sections" }),
    ).toHaveCount(0);
    await expect(page.locator(".bar")).toBeVisible();
    expect(await overflow(page)).toBe(0);
  }

  await page.setViewportSize({ width: 900, height: 844 });
  expect((await page.locator(".rail").boundingBox())?.width).toBe(340);
  await expect(page.locator(".bar")).toBeHidden();
  await expect(
    page.getByRole("navigation", { name: "Sections" }),
  ).toBeVisible();
});

test("gives the focus to the section that replaces the focused card", async ({
  page,
}) => {
  await serveLongSheet(page, false);
  await page.goto(address);
  const card = page.getByRole("link", { name: "Section suivante" });

  await card.focus();
  await page.keyboard.press("Enter");

  await expect(
    page.getByRole("article", { name: "Section 2 sur 3" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("region", { name: "Tableau" })).toBeFocused();
});

test("leaves the arrows to a focused formula", async ({ page }) => {
  await page.goto(address);
  const formula = page.getByRole("region", { name: "Formule" });

  await formula.focus();
  await expect(formula).toBeFocused();
  await page.keyboard.press("ArrowRight");

  await expect(page).toHaveURL(/introduction$/);
});

test("tells the elements apart by their shape (E05-REQ-10)", async ({
  page,
}) => {
  await page.goto(address);

  await expect(page.locator(".complement")).toHaveCSS("border-style", "dashed");
  await expect(page.locator(".correction")).toHaveCSS("border-style", "solid");
  await expect(page.locator(".element .pitfall")).toHaveCSS(
    "background-color",
    color("pitfall-bg"),
  );
  await expect(page.locator(".element:not(.correction) dl")).toHaveCSS(
    "background-color",
    color("chapter-1-tint"),
  );
  const said = await page.locator(".said").boundingBox();
  const fix = await page.locator(".fix").boundingBox();
  expect(said && fix && said.x + said.width <= fix.x).toBe(true);
});

test("has no removal notice when nothing was removed", async ({ page }) => {
  await serveLongSheet(page, false);
  await page.route("**/content/systemes/introduction/notes.status.json*", (r) =>
    r.fulfill({ json: { formatVersion: 1, state: "ready", calls: [] } }),
  );
  await page.goto(address);

  await expect(page.locator(".rail .support").first()).toHaveText(
    "Fiche : prêt",
  );
  await expect(page.locator(".removals")).toHaveCount(0);
});
