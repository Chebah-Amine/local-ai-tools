import { readFileSync } from "node:fs";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { CARD_LIMITS, cardsSchema } from "../src/format/cards.ts";
import { notesHash } from "../src/format/diagrams.ts";
import { notesSchema } from "../src/format/notes.ts";
import {
  color,
  consoleErrors,
  long,
  overflow,
  serveLongSheet,
} from "./support.ts";

const folder = "**/content/systemes/introduction";
const sheet = "/#/systemes/introduction";
const address = `${sheet}/cartes`;
const key = "revisio:systemes:introduction:cards";

const fixture = cardsSchema.parse(
  JSON.parse(
    readFileSync(
      new URL(
        "fixtures/courses/systemes/introduction/cards.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ),
);

const count = (page: Page) => page.locator(".count");
const front = (page: Page) => page.getByRole("heading", { level: 2 });
const back = (page: Page) => page.getByRole("status");
const score = (page: Page) => page.locator(".score");
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const flip = (page: Page) => button(page, "Retourner");
const knew = (page: Page) => button(page, "Je savais");
const toReview = (page: Page) => button(page, "À revoir");
const replayMissed = (page: Page) => button(page, "Revoir les cartes à revoir");
const replayAll = (page: Page) => button(page, "Revoir toutes les cartes");
const railState = (page: Page) => page.locator(".rail .support");

/** Flips and judges the card shown. */
async function judge(page: Page, known: boolean) {
  await flip(page).click();
  await (known ? knew(page) : toReview(page)).click();
}

test("opens on the front of the first card, in the colour of the chapter", async ({
  page,
}) => {
  const errors = consoleErrors(page);
  await page.goto(address);

  await expect(count(page)).toHaveText("Carte 1 sur 3");
  await expect(front(page)).toHaveText("Système");
  await expect(page.locator(".rail")).toHaveCSS(
    "background-color",
    color("chapter-1"),
  );
  await expect(railState(page)).toHaveText(["Cartes : prêt"]);
  await expect(page.getByRole("main").getByRole("button")).toHaveText([
    "Retourner",
    "Carte suivante",
  ]);
  await expect(back(page)).toBeEmpty();
  for (const selector of [".sources", ".flag"]) {
    await expect(page.locator(selector)).toHaveCount(0);
  }
  await page.waitForLoadState("networkidle");
  expect(errors).toEqual([]);
});

test("flips each card with its sources, counts and replays", async ({
  page,
}) => {
  await page.goto(address);

  await flip(page).click();
  await expect(front(page)).toHaveText("Système");
  await expect(back(page)).toHaveText("Des éléments reliés par des flux.");
  // Two cited elements of one slide give one label
  await expect(page.locator(".sources .chip")).toHaveText(["diapo 1"]);
  await expect(page.locator(".flag")).toHaveCount(0);
  await knew(page).click();

  await expect(count(page)).toHaveText("Carte 2 sur 3");
  await expect(back(page)).toBeEmpty();
  await flip(page).click();
  await expect(page.locator(".sources .chip")).toHaveText([
    "notes de la diapo 1",
    "notes de l'étudiant (introduction.md)",
  ]);
  await toReview(page).click();

  await flip(page).click();
  await expect(page.locator(".flag")).toHaveText("Correction");
  await toReview(page).click();
  await expect(score(page)).toHaveText("1 carte(s) sue(s) et 2 à revoir");

  await replayMissed(page).click();
  await expect(count(page)).toHaveText("Carte 1 sur 2");
  await expect(front(page)).toHaveText("Stock");
  await judge(page, true);
  await expect(count(page)).toHaveText("Carte 2 sur 2");
  await expect(front(page)).toHaveText("Comment un stock change-t-il ?");
  await judge(page, true);
  // Counted over all cards
  await expect(score(page)).toHaveText("3 carte(s) sue(s) et 0 à revoir");
  await expect(replayMissed(page)).toHaveCount(0);

  await replayAll(page).click();
  await expect(count(page)).toHaveText("Carte 1 sur 3");
  await expect(front(page)).toHaveText("Système");
});

test("browses the cards without judging them", async ({ page }) => {
  await page.goto(address);

  await button(page, "Carte suivante").click();
  await expect(count(page)).toHaveText("Carte 2 sur 3");
  await expect(front(page)).toBeFocused();
  await button(page, "Carte précédente").click();
  await expect(count(page)).toHaveText("Carte 1 sur 3");
  for (const name of ["Carte suivante", "Carte suivante", "Voir le résultat"]) {
    await button(page, name).click();
  }
  await expect(score(page)).toHaveText("0 carte(s) sue(s) et 0 à revoir");
  await expect(page.getByText("3 carte(s) non jugée(s)")).toBeVisible();
  await button(page, "Carte précédente").click();
  await expect(count(page)).toHaveText("Carte 3 sur 3");
});

test("resumes after a reload, until the cards change", async ({ page }) => {
  await page.goto(address);
  await judge(page, false);
  await flip(page).click();
  await expect(back(page)).not.toBeEmpty();

  await page.reload();
  await expect(count(page)).toHaveText("Carte 2 sur 3");
  await expect(flip(page)).toBeVisible();
  await expect(back(page)).toBeEmpty();
  await judge(page, true);
  await judge(page, true);

  await page.reload();
  await expect(score(page)).toHaveText("2 carte(s) sue(s) et 1 à revoir");
  await replayMissed(page).click();
  await page.reload();
  await expect(count(page)).toHaveText("Carte 1 sur 1");
  await expect(front(page)).toHaveText("Système");

  await page.route(`${folder}/cards.json*`, (route) =>
    route.fulfill({
      json: { ...fixture, cards: fixture.cards.slice(1) },
    }),
  );
  await page.reload();
  await expect(count(page)).toHaveText("Carte 1 sur 2");
});

for (const [name, script] of [
  ["malformed", () => `localStorage.setItem("${key}", "{")`],
  [
    "refused",
    () => `Object.defineProperty(window, "localStorage", {
      get: () => {
        throw new DOMException("refused", "SecurityError");
      },
    })`,
  ],
] as const) {
  test(`works with a storage that is ${name}`, async ({ page }) => {
    const errors = consoleErrors(page);
    await page.addInitScript(script());
    await page.goto(address);

    for (const known of [true, true, false]) await judge(page, known);
    await expect(score(page)).toHaveText("2 carte(s) sue(s) et 1 à revoir");
    await replayAll(page).click();
    await expect(count(page)).toHaveText("Carte 1 sur 3");
    expect(errors).toEqual([]);
  });
}

test("leads from the sheet to the cards and back", async ({ page }) => {
  const link = { name: "Réviser les cartes" };
  await page.goto(sheet);
  await expect(railState(page).last()).toHaveText("Cartes : prêt");

  await page.getByRole("article").getByRole("link", link).click();
  await expect(page).toHaveURL(/introduction\/cartes$/);
  await expect(count(page)).toHaveText("Carte 1 sur 3");

  await page.getByRole("link", { name: "La fiche" }).click();
  await expect(page).toHaveURL(/introduction$/);
  await expect(count(page)).toHaveText("Section 1 sur 1");
  await page.locator(".rail").getByRole("link", link).click();
  await expect(count(page)).toHaveText("Carte 1 sur 3");
});

test("offers the cards below the last section only", async ({ page }) => {
  await serveLongSheet(page, false);
  await serve(page, {
    change: { notes: await notesHash(notesSchema.parse(long)) },
  });
  const link = { name: "Réviser les cartes" };
  const offer = page.getByRole("article").getByRole("link", link);

  await page.goto(sheet);
  await expect(count(page)).toHaveText("Section 1 sur 3");
  // The rail link says the cards have been read
  await expect(page.locator(".rail").getByRole("link", link)).toBeVisible();
  await expect(offer).toHaveCount(0);

  await page.goto(`${sheet}/3`);
  await expect(count(page)).toHaveText("Section 3 sur 3");
  await expect(offer).toBeVisible();
});

test("says there are no cards for a chapter without them", async ({ page }) => {
  const errors = consoleErrors(page);
  for (const chapter of ["boucles", "delais"]) {
    await page.goto(`/#/systemes/${chapter}/cartes`);

    await expect(page.locator(".rail .back")).toHaveAttribute(
      "href",
      `#/systemes/${chapter}`,
    );
    await expect(
      page.getByText("Aucune carte à afficher pour ce chapitre."),
    ).toBeVisible();
    // The sheet of "delais" holds complements alone: no state to tell
    await expect(railState(page)).toHaveText(
      chapter === "boucles" ? ["Cartes : à générer"] : [],
    );
  }
  await page.waitForLoadState("networkidle");
  expect(errors).toEqual([]);

  await page.getByRole("link", { name: "Retour à la fiche" }).click();
  await expect(page).toHaveURL(/delais$/);
});

type Served = { status?: string | null; change?: object };

async function serve(page: Page, { status = "ready", change }: Served) {
  await page.route(`${folder}/cards.status.json*`, (route) =>
    status === null
      ? route.fulfill({ status: 204 })
      : route.fulfill({
          json: { formatVersion: 1, state: status, calls: [] },
        }),
  );
  await page.route(`${folder}/cards.json*`, (route) =>
    status === null || (status === "failed" && !change)
      ? route.fulfill({ status: 204 })
      : route.fulfill({ json: { ...fixture, ...change } }),
  );
}

for (const [name, served, state, readable] of [
  ["ready cards", {}, "prêt", true],
  ["no cards", { status: null }, "à générer", false],
  ["a failure", { status: "failed" }, "échoué", false],
  [
    "a failed update",
    { status: "failed", change: {} },
    "échec de la mise à jour",
    true,
  ],
  ["cards of another sheet", { change: { notes: "old" } }, "à générer", false],
  [
    "an unknown format",
    { change: { formatVersion: 999 } },
    "à régénérer",
    false,
  ],
] as const) {
  test(`states ${name} on the rail and the tile`, async ({ page }) => {
    const errors = consoleErrors(page);
    await serve(page, served);
    await page.goto(address);

    await expect(railState(page)).toHaveText([`Cartes : ${state}`]);
    await expect(flip(page)).toHaveCount(readable ? 1 : 0);

    await page.goto(sheet);
    // Only the sheet shows it: the cards screen may still be there
    await expect(count(page)).toHaveText("Section 1 sur 1");
    await expect(railState(page).last()).toHaveText(`Cartes : ${state}`);
    await expect(
      page.getByRole("link", { name: "Réviser les cartes" }),
    ).toHaveCount(readable ? 2 : 0);
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);

    await page.goto("/#/systemes");
    await expect(page.locator(".tile").first()).toContainText(
      `Cartes : ${state}`,
    );
  });
}

test("says nothing of quiz nor cards for complements only", async ({
  page,
}) => {
  const errors = consoleErrors(page);
  await page.route(`${folder}/notes.json*`, (route) =>
    route.fulfill({
      json: {
        formatVersion: 1,
        sections: [
          {
            title: "Seule",
            elements: [
              {
                id: "e1",
                nature: "complement",
                block: { kind: "paragraph", text: "Explication" },
              },
            ],
          },
        ],
      },
    }),
  );

  await page.goto(sheet);
  await expect(count(page)).toHaveText("Section 1 sur 1");
  await expect(railState(page)).toHaveText([
    "Fiche : prêt",
    "Schémas : à générer",
  ]);
  for (const name of ["Faire le QCM", "Réviser les cartes"]) {
    await expect(page.getByRole("link", { name })).toHaveCount(0);
  }
  await page.waitForLoadState("networkidle");
  expect(errors).toEqual([]);

  // The list logs the absent files of the other chapters
  await page.goto("/#/systemes");
  const tile = page.locator(".tile").first();
  await expect(tile).toContainText("Fiche : prêt");
  await expect(tile).not.toContainText("QCM");
  await expect(tile).not.toContainText("Cartes");
});

test("shows the pages without a cards line when its request fails", async ({
  page,
}) => {
  await page.route(`${folder}/cards*`, (route) => route.abort());
  await page.goto(sheet);
  await expect(railState(page)).toHaveText([
    "Fiche : prêt",
    "Schémas : à générer",
    "QCM : prêt",
  ]);

  await page.goto("/#/systemes");
  await expect(page.locator(".tile").first()).toContainText("QCM : prêt");
  await expect(page.locator(".tile").first()).not.toContainText("Cartes");

  await page.goto(address);
  await expect(page.getByText("Aucune carte à afficher")).toBeVisible();
  await expect(railState(page)).toHaveCount(0);
});

/** Presses Tab until the element has the focus. */
async function tabTo(page: Page, target: Locator) {
  for (let presses = 0; presses < 20; presses += 1) {
    if (await target.evaluate((node) => node === document.activeElement)) break;
    await page.keyboard.press("Tab");
  }
  await expect(target).toBeFocused();
}

/** The focus is on the element, and seen. */
async function expectFocus(target: Locator) {
  await expect(target).toBeFocused();
  await expect(target).toHaveCSS("outline-style", "solid");
}

/** Judges the card shown by keyboard. */
async function judgeByKeyboard(page: Page, known: boolean, press: string) {
  await tabTo(page, flip(page));
  await page.keyboard.press(press);
  await expectFocus(back(page));
  await expect(page.locator(".sources .chip").first()).toBeVisible();
  expect(await overflow(page)).toBe(0);
  await tabTo(page, known ? knew(page) : toReview(page));
  await page.keyboard.press(press);
}

for (const scheme of ["light", "dark"] as const) {
  test(`is revised by keyboard at 390 px in ${scheme}`, async ({ page }) => {
    const errors = consoleErrors(page);
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(address);

    await judgeByKeyboard(page, true, "Enter");
    await expectFocus(front(page));
    await judgeByKeyboard(page, false, "Space");
    await expectFocus(front(page));
    await judgeByKeyboard(page, true, "Enter");
    await expectFocus(score(page));
    await expect(score(page)).toHaveText("2 carte(s) sue(s) et 1 à revoir");

    await page.reload();
    await expect(score(page)).toHaveText("2 carte(s) sue(s) et 1 à revoir");
    expect(await overflow(page)).toBe(0);
    await tabTo(page, replayMissed(page));
    await page.keyboard.press("Enter");
    await expectFocus(front(page));
    await expect(count(page)).toHaveText("Carte 1 sur 1");
    await judgeByKeyboard(page, true, "Space");
    await expectFocus(score(page));

    await tabTo(page, replayAll(page));
    await page.keyboard.press("Space");
    await expectFocus(front(page));
    await expect(count(page)).toHaveText("Carte 1 sur 3");
    expect(errors).toEqual([]);
  });

  test(`fits a long series at 390 px in ${scheme}`, async ({ page }) => {
    const cards = Array.from({ length: 120 }, (_, index) => ({
      ...fixture.cards[0],
      id: `c${index + 1}`,
    }));
    await serve(page, { change: { cards } });
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(address);

    await expect(count(page)).toHaveText("Carte 1 sur 120");
    expect(await overflow(page)).toBe(0);
  });

  test(`fits the longest texts at 390 px in ${scheme}`, async ({ page }) => {
    await serve(page, {
      change: {
        cards: [
          {
            id: "c1",
            front: "x".repeat(CARD_LIMITS.front),
            back: "y".repeat(CARD_LIMITS.back),
            elements: ["e1"],
          },
        ],
      },
    });
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(address);

    await expect(flip(page)).toBeVisible();
    expect(await overflow(page)).toBe(0);
    await flip(page).click();
    await expect(back(page)).not.toBeEmpty();
    expect(await overflow(page)).toBe(0);
  });
}
