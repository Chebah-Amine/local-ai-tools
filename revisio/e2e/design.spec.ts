import { expect, type Locator, type Page, test } from "@playwright/test";
import { DESIGN } from "../src/format/design.ts";

/** A token as the browser reports a computed colour. */
function rgb(hex: string): string {
  const channel = (at: number) => Number.parseInt(hex.slice(at, at + 2), 16);
  return `rgb(${channel(1)}, ${channel(3)}, ${channel(5)})`;
}

const themes = [
  { scheme: "light", suffix: "" },
  { scheme: "dark", suffix: "-dark" },
] as const;

const color = (name: string) =>
  rgb((DESIGN.colors as Record<string, string>)[name] ?? "");

const width = async (locator: Locator) =>
  (await locator.boundingBox())?.width ?? 0;

async function fitsTheWindow(page: Page) {
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBe(0);
}

for (const { scheme, suffix } of themes) {
  test(`draws the courses and chapters in ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/");

    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      color(`bg${suffix}`),
    );

    await page.goto("/#/systemes");
    const tiles = page.locator(".tile");
    await expect(tiles).toHaveCount(5);
    // Tiles without sheet take the tint of their colour
    const fills = [
      "chapter-1",
      "chapter-2-tint",
      "chapter-3-tint",
      "chapter-4",
      "chapter-5-tint",
    ];
    for (const [rank, fill] of fills.entries()) {
      await expect(tiles.nth(rank)).toHaveCSS(
        "background-color",
        color(`${fill}${suffix}`),
      );
    }
  });
}

test("serves the font from the local server", async ({ page, baseURL }) => {
  const fonts: string[] = [];
  page.on("response", (response) => {
    if (response.url().endsWith(".woff2") && response.ok()) {
      fonts.push(response.url());
    }
  });
  await page.goto("/");
  await expect(page.getByRole("link")).toHaveCount(2);

  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].some(
      (face) =>
        face.family.includes("Atkinson Next") && face.status === "loaded",
    );
  });
  expect(loaded).toBe(true);
  expect(fonts.length).toBeGreaterThan(0);
  expect(fonts.every((url) => url.startsWith(`${baseURL}/`))).toBe(true);
});

test("shows one card per course with a strip per chapter", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Revisio");
  const cards = page.locator(".course");
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0).locator(".strips i")).toHaveText([
    "1",
    "2",
    "3",
    "4",
    "5",
  ]);
  await expect(cards.nth(1).locator(".strips i")).toHaveText(["1"]);
  await expect(cards.nth(1).locator(".mark")).toHaveText("découpage échoué");

  const first = cards.nth(0).locator(".strips i").first();
  const before = await width(first);
  await cards.nth(0).hover();
  await expect.poll(() => width(first)).toBeGreaterThan(before * 1.5);
});

test("shows the chapters as tiles, linked when they have a sheet", async ({
  page,
}) => {
  await page.goto("/#/systemes");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Dynamique des systèmes",
  );
  await expect(
    page.getByRole("link", { name: "Tous les cours" }),
  ).toBeVisible();
  const tiles = page.locator(".tile");
  await expect(tiles.locator(".big")).toHaveText(["1", "2", "3", "4", "5"]);
  await expect(page.locator("a.tile h2")).toHaveText([
    "Introduction",
    "Délais",
  ]);
  await expect(page.locator(".tile.off h2")).toHaveText([
    "Boucles",
    "Stocks et flux",
    "Archétypes",
  ]);
  await expect(page.locator(".tile.off").locator("a, .go")).toHaveCount(0);
  await expect(page.locator(".go")).toHaveCount(2);
  for (const state of [".failed b", ".to-regenerate b"]) {
    await expect(page.locator(state)).toHaveCSS("color", color("bad"));
  }
  await expect(page.locator(".update-failed")).toHaveCSS(
    "background-color",
    color("field-ink"),
  );
});

test("says that there is no course", async ({ page }) => {
  await page.route("**/content/index.json", (route) =>
    route.fulfill({ json: { courses: [] } }),
  );
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Aucun cours pour l'instant.",
  );
  await expect(page.getByRole("main")).toContainText(
    "Placez les fichiers d'un cours dans cours/<dossier>/, puis lancez npm run generate -- <course-slug>.",
  );
});

test("says that the server is down", async ({ page }) => {
  await page.route("**/content/**", (route) => route.abort());
  await page.goto("/");

  const alert = page.getByRole("alert");
  await expect(alert.getByRole("heading")).toHaveText(
    "Impossible de lire les cours",
  );
  await expect(alert).toContainText(
    "Vérifiez que Revisio est toujours ouvert, puis rechargez la page.",
  );
});

test("leads back to the courses from an unknown address", async ({ page }) => {
  for (const [address, title] of [
    ["/#/inconnu", "Ce cours n'existe pas."],
    ["/#/systemes/ancien", "Ce chapitre n'existe pas."],
  ] as const) {
    await page.goto(address);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(
      page.getByRole("link", { name: "Tous les cours" }),
    ).toHaveAttribute("href", "#/");
  }
});

test("waits with four squares, still when motion is reduced", async ({
  page,
}) => {
  // Never answered: the wait stays on screen
  await page.route("**/content/index.json", () => {});
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Chargement…",
  );
  const squares = page.locator(".wait i");
  await expect(squares).toHaveCount(4);
  await expect(page.locator(".wait")).toHaveAttribute("aria-hidden", "true");
  await expect(squares.first()).toHaveCSS("animation-name", "hop");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(squares.first()).toHaveCSS("animation-name", "none");
});

test("marks the title of a course whose split failed", async ({ page }) => {
  await page.goto("/#/finance");

  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "découpage échoué",
  );
});

test("says that a course has no chapter", async ({ page }) => {
  await page.route("**/content/finance/course.json", async (route) => {
    const course = await (await route.fetch()).json();
    await route.fulfill({ json: { ...course, chapters: [] } });
  });
  await page.goto("/#/finance");

  await expect(page.getByText("Aucun chapitre à afficher.")).toBeVisible();
});

test("fits a phone, strips above the title", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const card = page.locator(".course").first();
  const strips = await card.locator(".strips").boundingBox();
  const title = await card.locator(".course-title").boundingBox();
  expect(strips && title && strips.y + strips.height <= title.y).toBe(true);
  await fitsTheWindow(page);

  await page.goto("/#/systemes");
  await expect(page.locator(".tile")).toHaveCount(5);
  await fitsTheWindow(page);
});

test("is browsed with the keyboard", async ({ page }) => {
  async function tabTo(name: string) {
    await page.keyboard.press("Tab");
    const link = page.getByRole("link", { name });
    await expect(link).toBeFocused();
    await expect(link).toHaveCSS("outline-style", "solid");
    await expect(link).toHaveCSS("outline-width", "3px");
    await expect(link).toHaveCSS("outline-offset", "3px");
  }

  await page.goto("/");
  await expect(page.locator(".strips").first()).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  await tabTo("Dynamique des systèmes");
  await tabTo("Finance d'entreprise");

  await page.goto("/#/systemes");
  await expect(page.locator(".tile")).toHaveCount(5);
  await expect(page.locator(".big:not([aria-hidden=true])")).toHaveCount(0);
  await expect(page.locator("svg:not([aria-hidden=true])")).toHaveCount(0);
  await tabTo("Tous les cours");
  await tabTo("Introduction");
  await tabTo("Délais");
});
