import { expect, type Page, test } from "@playwright/test";
import { DESIGN } from "../src/format/design.ts";
import { notesHash } from "../src/format/diagrams.ts";
import { notesSchema } from "../src/format/notes.ts";
import { consoleErrors, element, overflow } from "./support.ts";

const folder = "**/content/systemes/introduction";
const address = "/#/systemes/introduction";

const paragraph = (text: string) => ({ kind: "paragraph", text });

const notes = {
  formatVersion: 1,
  sections: [
    {
      title: "Boucles",
      elements: [
        element("e1", paragraph("Un flux remplit un stock.")),
        {
          ...element("e2", paragraph("Le stock freine le flux.")),
          nature: "correction",
          statement: "Le stock accélère le flux.",
          reason: "La boucle est équilibrante.",
        },
        element("e3", { kind: "list", items: ["Un point"] }),
      ],
    },
    { title: "Suite", elements: [element("e4", paragraph("Fin."))] },
  ],
};

// Three areas to sample: the ground, a box and an accent
const svg = [
  '<svg viewBox="0 0 760 200">',
  '<rect class="box" x="40" y="40" width="300" height="120"/>',
  '<rect class="accent" x="420" y="40" width="300" height="120"/>',
  '<text x="60" y="100">Stock</text></svg>',
].join("");

const diagram = (id: string, title: string, elements: string[]) => ({
  id,
  title,
  idea: "Idée",
  alt: `Schéma : ${title}`,
  elements,
  svg,
});

type Served = { state?: string; formatVersion?: number; hash?: string };

async function serve(
  page: Page,
  { state = "ready", formatVersion = 1, hash }: Served = {},
  file = true,
) {
  const current = await notesHash(notesSchema.parse(notes));
  await page.route(`${folder}/notes.json*`, (route) =>
    route.fulfill({ json: notes }),
  );
  await page.route(`${folder}/diagrams.status.json*`, (route) =>
    route.fulfill({ json: { formatVersion: 1, state, calls: [] } }),
  );
  await page.route(`${folder}/diagrams.json*`, (route) =>
    file
      ? route.fulfill({
          json: {
            formatVersion,
            notes: hash ?? current,
            diagrams: [
              diagram("d1", "La boucle", ["e1", "e2"]),
              diagram("d2", "Le stock", ["e3"]),
            ],
          },
        })
      : route.fulfill({ status: 204 }),
  );
}

/** Colours the browser draws in the first image, at points of its viewBox. */
const pixels = (page: Page) =>
  page
    .locator(".diagram img")
    .first()
    .evaluate(async (image: HTMLImageElement) => {
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 760;
      canvas.height = 200;
      const context = canvas.getContext("2d");
      context?.drawImage(image, 0, 0, 760, 200);
      return [
        [10, 10],
        [300, 140],
        [600, 100],
      ].map(([x = 0, y = 0]) => {
        const [r, g, b] = context?.getImageData(x, y, 1, 1).data ?? [];
        return `#${[r, g, b].map((c) => c?.toString(16).padStart(2, "0")).join("")}`;
      });
    });

const { colors } = DESIGN;

test("shows each diagram under its element, styled in both themes", async ({
  page,
}) => {
  const errors = consoleErrors(page);
  await serve(page);
  const response = await page.goto(address);
  expect(response?.headers()["content-security-policy"]).toContain(
    "img-src 'self' data:",
  );

  const figures = page.locator(".diagram");
  await expect(figures.locator("figcaption")).toHaveText([
    "La boucleCorrection",
    "Le stock",
  ]);
  await expect(figures.first().locator(".chip")).toHaveText(["diapo 1"]);
  await expect(
    page.getByRole("img", { name: "Schéma\u00a0: La boucle" }),
  ).toBeVisible();
  // Right after the last element it cites
  await expect(page.locator(".correction + .diagram")).toContainText(
    "La boucle",
  );
  await expect(page.locator(".rail .support")).toHaveText([
    "Fiche : prêt",
    "Schémas : prêt",
    "QCM : à générer",
    "Cartes : à générer",
  ]);

  await expect
    .poll(() => pixels(page))
    .toEqual([colors.bg, colors.soft, colors["chapter-1"]]);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect
    .poll(() => pixels(page))
    .toEqual([
      colors["bg-dark"],
      colors["soft-dark"],
      colors["chapter-1-dark"],
    ]);

  await page.waitForLoadState("networkidle");
  expect(errors).toEqual([]);
});

test("fits the diagrams to the reading width", async ({ page }) => {
  await serve(page);
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(address);
    const image = page.locator(".diagram img").first();
    await expect(image).toBeVisible();

    const box = await image.boundingBox();
    const column = await page.locator(".sheet article").boundingBox();
    expect(box?.width).toBeCloseTo(column?.width ?? 0, 0);
    // The drawing keeps its proportions inside a border of 1px
    const drawn = (((box?.width ?? 0) - 2) * 200) / 760;
    expect(box?.height).toBeCloseTo(drawn + 2, 0);
    expect(await overflow(page)).toBe(0);
  }
});

test("keeps the keyboard navigation with a diagram", async ({ page }) => {
  await serve(page);
  await page.goto(address);
  await expect(page.locator(".diagram")).toHaveCount(2);
  const count = page.locator(".count");

  await page.keyboard.press("ArrowRight");
  await expect(count).toHaveText("Section 2 sur 2");
  await page.keyboard.press("ArrowLeft");
  await expect(count).toHaveText("Section 1 sur 2");

  const next = page.getByRole("link", { name: "Section suivante" });
  for (let presses = 0; presses < 10; presses += 1) {
    await page.keyboard.press("Tab");
    if (await next.evaluate((node) => node === document.activeElement)) break;
  }
  await expect(next).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("article", { name: "Section 2 sur 2" }),
  ).toBeFocused();
});

for (const [name, served, file, state, shown] of [
  ["a stale file", { hash: "old" }, true, "à générer", 0],
  ["a failure", { state: "failed" }, false, "échoué", 0],
  ["a failed update", { state: "failed" }, true, "échec de la mise à jour", 2],
  ["an unknown format", { formatVersion: 999 }, true, "à régénérer", 0],
] as const) {
  test(`states ${name} and keeps the sheet readable`, async ({ page }) => {
    const errors = consoleErrors(page);
    await serve(page, served, file);
    await page.goto(address);

    await expect(page.locator(".rail .support")).toHaveText([
      "Fiche : prêt",
      `Schémas : ${state}`,
      "QCM : à générer",
      "Cartes : à générer",
    ]);
    await expect(page.locator(".correction")).toBeVisible();
    await expect(page.locator(".diagram")).toHaveCount(shown);

    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);

    // The list logs the absent files of other chapters: errors are read first
    await page.goto("/#/systemes");
    await expect(page.locator(".tile").first()).toContainText(
      `Schémas : ${state}`,
    );
  });
}
