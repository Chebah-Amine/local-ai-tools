import { expect, type Page, test } from "@playwright/test";
import { DESIGN } from "../src/format/design.ts";

/** A token as the browser reports a computed colour. */
function rgb(hex: string): string {
  const channel = (at: number) => Number.parseInt(hex.slice(at, at + 2), 16);
  return `rgb(${channel(1)}, ${channel(3)}, ${channel(5)})`;
}

const color = (name: keyof typeof DESIGN.colors) => rgb(DESIGN.colors[name]);

const source = {
  document: "Livre 1.pptx",
  location: "slide",
  slide: "a1",
  quote: "citation",
};

const element = (id: string, block: object) => ({
  id,
  nature: "course",
  block,
  sources: [source],
});

/** A sheet of three sections, long enough to scroll. */
const long = {
  formatVersion: 1,
  sections: [
    {
      title: "Première : les flux",
      elements: Array.from({ length: 12 }, (_, index) =>
        element(`p${index}`, {
          kind: "paragraph",
          text: `Texte ${index} : « un flux » !`,
        }),
      ),
    },
    {
      title: "Deuxième",
      elements: [
        element("t", {
          kind: "table",
          headers: ["Élément", "`a : b`"],
          rows: [["Stock", "Eau"]],
        }),
        element("l", { kind: "list", items: ["Un point"] }),
        element("x", { kind: "formula", latex: "\\frac{" }),
      ],
    },
    {
      title: "Troisième",
      elements: [element("z", { kind: "paragraph", text: "Fin." })],
    },
  ],
};

/**
 * The fixtures have one section per sheet: the introduction gets three, and
 * the second chapter, "Boucles", a sheet when `nextToo`.
 */
async function serveLongSheet(page: Page, nextToo: boolean) {
  await page.route("**/content/systemes/introduction/notes.json", (route) =>
    route.fulfill({ json: long }),
  );
  if (!nextToo) return;
  await page.route("**/content/systemes/boucles/notes*", (route) =>
    route.fulfill({
      json: route.request().url().includes(".status.")
        ? { formatVersion: 1, state: "ready", calls: [] }
        : long,
    }),
  );
}

function consoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    // The browser asks for an icon the app does not have
    const icon = message.location().url.endsWith("/favicon.ico");
    if (message.type() === "error" && !icon) errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

const address = "/#/systemes/introduction";
const title = (page: Page) => page.getByRole("heading", { level: 2 });
const scrolled = (page: Page) => page.evaluate(() => window.scrollY);
const toBottom = (page: Page) =>
  page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

test("shows one section per address", async ({ page }) => {
  await serveLongSheet(page, false);

  for (const [suffix, expected] of [
    ["", "Première\u00a0: les flux"],
    ["/2", "Deuxième"],
    ["/0", "Première\u00a0: les flux"],
    ["/x", "Première\u00a0: les flux"],
    ["/99", "Troisième"],
  ] as const) {
    await page.goto(`${address}${suffix}`);
    await expect(title(page)).toHaveCount(1);
    expect(await title(page).textContent()).toBe(expected);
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

  const card = page.locator(".next");
  await expect(card).toContainText("Fin du chapitre");
  await page.waitForLoadState("networkidle");
  expect(errors).toEqual([]);

  await card.click();
  await expect(page).toHaveURL(/#\/systemes$/);
});

test("ends a chapter whose next one cannot be read", async ({ page }) => {
  await page.route("**/content/systemes/boucles/**", (route) => route.abort());
  await page.goto(address);

  await expect(page.locator(".next")).toContainText("Retour aux chapitres");
});

test("shows the rail alone without a sheet", async ({ page }) => {
  for (const [chapter, state] of [
    ["boucles", "à générer"],
    ["stocks", "échoué"],
    ["archetypes", "à régénérer"],
  ] as const) {
    await page.goto(`/#/systemes/${chapter}`);
    await expect(page.locator(".rail .support")).toHaveText(`Fiche : ${state}`);
    await expect(page.locator(".rail nav")).toHaveCount(0);
    await expect(page.getByRole("main")).toBeEmpty();
    // Red is kept for the tiles: it lacks contrast on a chapter colour
    await expect(page.locator(".rail .support b")).toHaveCSS(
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
  await page.route("**/content/systemes/introduction/notes.json", (route) =>
    route.fulfill({ json: { formatVersion: 1, sections } }),
  );
  await page.goto(`${address}/30`);

  await expect(page.locator("[aria-current=step]")).toBeInViewport();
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
    ).toBeVisible();
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    ).toBe(0);
  }

  await page.setViewportSize({ width: 900, height: 844 });
  expect((await page.locator(".rail").boundingBox())?.width).toBe(340);
});
