import { readFileSync } from "node:fs";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { notesHash } from "../src/format/diagrams.ts";
import { notesSchema } from "../src/format/notes.ts";
import { QUIZ_LIMITS, quizSchema } from "../src/format/quiz.ts";
import {
  color,
  consoleErrors,
  long,
  overflow,
  serveLongSheet,
} from "./support.ts";

const folder = "**/content/systemes/introduction";
const sheet = "/#/systemes/introduction";
const address = `${sheet}/qcm`;

const fixture = quizSchema.parse(
  JSON.parse(
    readFileSync(
      new URL(
        "fixtures/courses/systemes/introduction/quiz.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ),
);

const count = (page: Page) => page.locator(".count");
const verdict = (page: Page) => page.getByRole("status");
const statement = (page: Page) => page.getByRole("heading", { level: 2 });
const choice = (page: Page, text: string) =>
  page.locator(".choice").filter({ hasText: text });
const next = (page: Page) =>
  page.getByRole("button", { name: "Question suivante" });
const restart = (page: Page) =>
  page.getByRole("button", { name: "Recommencer" });
const railState = (page: Page) => page.locator(".rail .support");

/** Answers the three questions of the fixture: two right, the last wrong. */
const ANSWERS = ["flux", "Une quantité accumulée", "Instantanément"] as const;

async function answer(page: Page, from = 0, to: number = ANSWERS.length) {
  for (let at = from; at < to; at += 1) {
    await expect(count(page)).toHaveText(`Question ${at + 1} sur 3`);
    await choice(page, ANSWERS[at] ?? "").click();
    await expect(verdict(page)).not.toBeEmpty();
    if (at + 1 < to) await next(page).click();
  }
}

test("opens on the first question, in the colour of the chapter", async ({
  page,
}) => {
  const errors = consoleErrors(page);
  await page.goto(address);

  await expect(count(page)).toHaveText("Question 1 sur 3");
  await expect(page.locator(".choice")).toHaveCount(4);
  await expect(page.locator(".rail")).toHaveCSS(
    "background-color",
    color("chapter-1"),
  );
  await expect(railState(page)).toHaveText(["QCM : prêt"]);
  // Nothing of the correction before an answer
  await expect(verdict(page)).toBeEmpty();
  for (const selector of [".explanation", ".sources", ".flag", ".mark-name"]) {
    await expect(page.locator(selector)).toHaveCount(0);
  }
  await page.waitForLoadState("networkidle");
  expect(errors).toEqual([]);
});

test("corrects each answer with its sources and counts the score", async ({
  page,
}) => {
  await page.goto(address);

  await answer(page, 0, 1);
  await expect(verdict(page)).toHaveText("Juste");
  await expect(page.locator(".mark-name")).toHaveText(["Bonne réponse"]);
  // Two cited elements of one slide give one label
  await expect(page.locator(".sources .chip")).toHaveText(["diapo 1"]);
  await expect(page.locator(".flag")).toHaveCount(0);
  await next(page).click();

  await answer(page, 1, 2);
  await expect(page.locator(".sources .chip")).toHaveText([
    "notes de la diapo 1",
    "notes de l'étudiant (introduction.md)",
  ]);
  await next(page).click();

  await answer(page, 2, 3);
  await expect(verdict(page)).toHaveText(
    /^Faux\. Bonne réponse\s: Progressivement, par ses flux$/,
  );
  await expect(choice(page, "Instantanément")).toContainText("Votre réponse");
  await expect(choice(page, "Progressivement")).toContainText("Bonne réponse");
  await expect(choice(page, "Progressivement")).toHaveCSS(
    "background-color",
    color("chapter-1"),
  );
  await expect(choice(page, "Instantanément")).toHaveCSS(
    "border-top-color",
    color("bad"),
  );
  await expect(page.locator(".explanation")).toContainText("par ses flux");
  await expect(page.locator(".sources .chip")).toHaveText(["diapo 1"]);
  await expect(page.locator(".flag")).toHaveText("Correction");
  for (const button of await page.locator(".choice").all()) {
    await expect(button).toBeDisabled();
  }
  await expect(next(page)).toHaveCount(0);
  await expect(page.locator(".score")).toHaveText(
    "2 bonne(s) réponse(s) sur 3",
  );

  await restart(page).click();
  await expect(count(page)).toHaveText("Question 1 sur 3");
  await expect(statement(page)).toBeFocused();
  await page.reload();
  await expect(count(page)).toHaveText("Question 1 sur 3");
});

test("browses the questions without answering them", async ({ page }) => {
  await page.goto(address);
  const previous = page.getByRole("button", { name: "Question précédente" });
  const result = page.getByRole("button", { name: "Voir le résultat" });

  await expect(previous).toHaveCount(0);
  await next(page).click();
  await next(page).click();
  await expect(count(page)).toHaveText("Question 3 sur 3");
  await expect(statement(page)).toBeFocused();
  await answer(page, 2);
  await result.click();
  await expect(page.locator(".score")).toBeFocused();
  await expect(page.getByText("2 question(s) sans réponse")).toBeVisible();
  await previous.click();
  await expect(choice(page, "Instantanément")).toContainText("Votre réponse");

  // A reload comes back to the first question left open
  await page.reload();
  await expect(count(page)).toHaveText("Question 1 sur 3");
});

test("resumes after a reload, until the quiz changes", async ({ page }) => {
  await page.goto(address);
  await answer(page, 0, 2);

  await page.reload();
  await expect(count(page)).toHaveText("Question 3 sur 3");
  await answer(page, 2);

  await page.reload();
  await expect(page.locator(".score")).toHaveText(
    "2 bonne(s) réponse(s) sur 3",
  );
  await expect(page.locator(".choice")).toHaveCount(0);
  await expect(restart(page)).toBeVisible();

  await page.route(`${folder}/quiz.json*`, (route) =>
    route.fulfill({
      json: { ...fixture, questions: fixture.questions.slice(1) },
    }),
  );
  await page.reload();
  await expect(count(page)).toHaveText("Question 1 sur 2");
});

for (const [name, script] of [
  [
    "malformed",
    () => localStorage.setItem("revisio:systemes:introduction:quiz", "{"),
  ],
  [
    "refused",
    () =>
      Object.defineProperty(window, "localStorage", {
        get: () => {
          throw new DOMException("refused", "SecurityError");
        },
      }),
  ],
] as const) {
  test(`works with a storage that is ${name}`, async ({ page }) => {
    const errors = consoleErrors(page);
    await page.addInitScript(script);
    await page.goto(address);

    await answer(page);
    await expect(page.locator(".score")).toBeVisible();
    await restart(page).click();
    await expect(count(page)).toHaveText("Question 1 sur 3");
    expect(errors).toEqual([]);
  });
}

test("leads from the sheet to the quiz and back", async ({ page }) => {
  await page.goto(sheet);
  await expect(railState(page)).toHaveText([
    "Fiche : prêt",
    "Schémas : à générer",
    "QCM : prêt",
    "Cartes : prêt",
  ]);
  await expect(
    page.locator(".rail").getByRole("link", { name: "Faire le QCM" }),
  ).toBeVisible();

  await page
    .getByRole("article")
    .getByRole("link", { name: "Faire le QCM" })
    .click();
  await expect(page).toHaveURL(/introduction\/qcm$/);
  await expect(count(page)).toHaveText("Question 1 sur 3");

  await page.getByRole("link", { name: "La fiche" }).click();
  await expect(page).toHaveURL(/introduction$/);
  await expect(count(page)).toHaveText("Section 1 sur 1");
  await page
    .locator(".rail")
    .getByRole("link", { name: "Faire le QCM" })
    .click();
  await expect(count(page)).toHaveText("Question 1 sur 3");
});

test("offers the quiz below the last section only", async ({ page }) => {
  await serveLongSheet(page, false);
  await serve(page, {
    change: { notes: await notesHash(notesSchema.parse(long)) },
  });
  const offer = page
    .getByRole("article")
    .getByRole("link", { name: "Faire le QCM" });

  await page.goto(sheet);
  await expect(count(page)).toHaveText("Section 1 sur 3");
  // The rail link says the quiz has been read
  await expect(
    page.locator(".rail").getByRole("link", { name: "Faire le QCM" }),
  ).toBeVisible();
  await expect(offer).toHaveCount(0);

  await page.goto(`${sheet}/3`);
  await expect(count(page)).toHaveText("Section 3 sur 3");
  await expect(offer).toBeVisible();
});

test("says there is no quiz for a chapter without one", async ({ page }) => {
  const errors = consoleErrors(page);
  for (const chapter of ["boucles", "delais"]) {
    await page.goto(`/#/systemes/${chapter}/qcm`);

    await expect(page.locator(".rail .back")).toHaveAttribute(
      "href",
      `#/systemes/${chapter}`,
    );
    await expect(page.getByText("Aucun QCM à afficher")).toBeVisible();
    // The sheet of "delais" holds complements alone: no state to tell
    await expect(railState(page)).toHaveText(
      chapter === "boucles" ? ["QCM : à générer"] : [],
    );
  }
  await page.waitForLoadState("networkidle");
  expect(errors).toEqual([]);

  await page.getByRole("link", { name: "Retour à la fiche" }).click();
  await expect(page).toHaveURL(/delais$/);
});

type Served = { status?: string | null; change?: object };

async function serve(page: Page, { status = "ready", change }: Served) {
  await page.route(`${folder}/quiz.status.json*`, (route) =>
    status === null
      ? route.fulfill({ status: 204 })
      : route.fulfill({
          json: { formatVersion: 1, state: status, calls: [] },
        }),
  );
  await page.route(`${folder}/quiz.json*`, (route) =>
    status === null || (status === "failed" && !change)
      ? route.fulfill({ status: 204 })
      : route.fulfill({ json: { ...fixture, ...change } }),
  );
}

for (const [name, served, state, readable] of [
  ["a ready quiz", {}, "prêt", true],
  ["no quiz", { status: null }, "à générer", false],
  ["a failure", { status: "failed" }, "échoué", false],
  [
    "a failed update",
    { status: "failed", change: {} },
    "échec de la mise à jour",
    true,
  ],
  ["a quiz of another sheet", { change: { notes: "old" } }, "à générer", false],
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

    await expect(railState(page)).toHaveText([`QCM : ${state}`]);
    await expect(page.locator(".choice")).toHaveCount(readable ? 4 : 0);

    await page.goto(sheet);
    await expect(railState(page).nth(2)).toHaveText(`QCM : ${state}`);
    await expect(page.getByRole("link", { name: "Faire le QCM" })).toHaveCount(
      readable ? 2 : 0,
    );
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);

    await page.goto("/#/systemes");
    await expect(page.locator(".tile").first()).toContainText(`QCM : ${state}`);
  });
}

test("shows the pages without a QCM line when its request fails", async ({
  page,
}) => {
  await page.route(`${folder}/quiz*`, (route) => route.abort());
  await page.goto(sheet);
  await expect(railState(page)).toHaveText([
    "Fiche : prêt",
    "Schémas : à générer",
    "Cartes : prêt",
  ]);

  await page.goto("/#/systemes");
  await expect(page.locator(".tile").first()).toContainText("Fiche : prêt");
  await expect(page.locator(".tile").first()).not.toContainText("QCM");

  await page.goto(address);
  await expect(page.getByText("Aucun QCM à afficher")).toBeVisible();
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

for (const scheme of ["light", "dark"] as const) {
  test(`is answered by keyboard at 390 px in ${scheme}`, async ({ page }) => {
    const errors = consoleErrors(page);
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(address);

    for (const [at, text] of ANSWERS.entries()) {
      await expect(count(page)).toHaveText(`Question ${at + 1} sur 3`);
      await tabTo(page, choice(page, text));
      await page.keyboard.press(at % 2 ? "Space" : "Enter");
      await expect(verdict(page)).toBeFocused();
      await expect(verdict(page)).toHaveCSS("outline-style", "solid");
      await expect(page.locator(".sources .chip").first()).toBeVisible();
      expect(await overflow(page)).toBe(0);
      if (at + 1 === ANSWERS.length) break;
      await tabTo(page, next(page));
      await page.keyboard.press("Enter");
      await expect(statement(page)).toBeFocused();
      await expect(statement(page)).toHaveCSS("outline-style", "solid");
    }
    await expect(page.locator(".score")).toHaveText(
      "2 bonne(s) réponse(s) sur 3",
    );

    await page.reload();
    await expect(page.locator(".score")).toHaveText(
      "2 bonne(s) réponse(s) sur 3",
    );
    expect(await overflow(page)).toBe(0);
    await tabTo(page, restart(page));
    await page.keyboard.press("Enter");
    await expect(statement(page)).toBeFocused();
    await expect(count(page)).toHaveText("Question 1 sur 3");
    expect(errors).toEqual([]);
  });
}

test("fits the longest texts at 390 px", async ({ page }) => {
  const long = (length: number, letter = "x") => letter.repeat(length);
  await serve(page, {
    change: {
      questions: [
        {
          id: "q1",
          statement: long(QUIZ_LIMITS.statement),
          choices: ["a", "b", "c", "d"].map((letter) =>
            long(QUIZ_LIMITS.choice, letter),
          ),
          answer: 0,
          explanation: long(QUIZ_LIMITS.explanation),
          elements: ["e1"],
        },
      ],
    },
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(address);
  await expect(page.locator(".choice")).toHaveCount(4);
  expect(await overflow(page)).toBe(0);

  await page.locator(".choice").nth(1).click();
  await expect(verdict(page)).toContainText("Faux");
  expect(await overflow(page)).toBe(0);
});
