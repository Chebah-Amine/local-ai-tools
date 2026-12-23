import { describe, expect, it } from "vitest";
import { readPdf } from "../../src/generation/adapters/pdf.ts";
import { buildPdf, type PageSpec } from "../fixtures/pdf.ts";

async function read(pages: PageSpec[]) {
  const result = await readPdf(buildPdf(pages));
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

const fingerprints = async (pages: PageSpec[]) =>
  (await read(pages)).slides.map((slide) => slide.fingerprint);

const deck = (numbers: string[], extra: Partial<PageSpec> = {}): PageSpec[] =>
  numbers.map((number, index) => ({
    lines: [`Chapitre ${"ABC"[index]}`, "Définition (suite)"],
    rectangle: 100 + 50 * index,
    number,
    ...extra,
  }));

describe("readPdf", () => {
  it("reads the text, a PNG image and a fingerprint of every page", async () => {
    const { slides, images } = await read(deck(["1", "2", "3"]));

    expect(slides).toEqual(
      ["A", "B", "C"].map((letter, index) => ({
        position: index + 1,
        title: "",
        text: `Chapitre ${letter}\nDéfinition (suite)`,
        notes: "",
        hidden: false,
        fingerprint: expect.stringMatching(/^[0-9a-f]{64}$/),
      })),
    );
    expect(images).toHaveLength(3);
    for (const image of images) {
      expect([...image.slice(1, 4)]).toEqual([...Buffer.from("PNG")]);
    }
  });

  it.each<[string, (n: number) => string, boolean]>([
    ["a bare number", (n) => `${n}`, false],
    ["a number over a total", (n) => `${n} / ${n + 7}`, false],
    ["a « Page n » header", (n) => `Page ${n}`, true],
  ])(
    "keeps fingerprints when a page is inserted before %s",
    async (_, label, numberAtTop) => {
      const before = deck([label(1), label(2)], { numberAtTop });
      const inserted = {
        lines: ["Nouvelle page"],
        number: label(1),
        numberAtTop,
      };
      const after = [inserted, ...deck([label(2), label(3)], { numberAtTop })];

      expect((await fingerprints(after)).slice(1)).toEqual(
        await fingerprints(before),
      );
    },
  );

  it("removes the printed number from the text but not from the image", async () => {
    const numbered = await read([{ lines: ["Texte"], number: "7" }]);
    const bare = await read([{ lines: ["Texte"] }]);

    expect(numbered.slides[0]?.text).toBe("Texte");
    expect(numbered.slides[0]?.fingerprint).toBe(bare.slides[0]?.fingerprint);
    expect(numbered.images[0]).not.toEqual(bare.images[0]);
  });

  it("keeps a number that belongs to a line of text in a margin", async () => {
    const result = (value: string) => ({
      texts: [
        { x: 50, y: 16, text: "Résultat :" },
        { x: 114, y: 16, text: value, bold: true },
      ],
    });
    const [first, second] = (await read([result("42"), result("43")])).slides;

    expect(first?.text).toContain("42");
    expect(first?.fingerprint).not.toBe(second?.fingerprint);
  });

  it("removes a number far from the footer title on its line", async () => {
    const texts = [{ x: 50, y: 16, text: "Cours de synthèse" }];
    const [first, second] = (
      await read([
        { texts, number: "7" },
        { texts, number: "8" },
      ])
    ).slides;

    expect(first?.text).toBe("Cours de synthèse");
    expect(first?.fingerprint).toBe(second?.fingerprint);
  });

  it("keeps a number written outside the margins", async () => {
    const [first, second] = (
      await read([{ lines: ["1969"] }, { lines: ["1970"] }])
    ).slides;

    expect(first?.text).toBe("1969");
    expect(first?.fingerprint).not.toBe(second?.fingerprint);
  });

  it.each<[string, PageSpec]>([
    ["its text", { lines: ["Après"], rectangle: 100 }],
    ["its drawing", { lines: ["Avant"], rectangle: 200 }],
  ])(
    "changes the fingerprint of a page when %s changes",
    async (_, changed) => {
      const page = { lines: ["Avant"], rectangle: 100 };

      expect(await fingerprints([changed])).not.toEqual(
        await fingerprints([page]),
      );
    },
  );

  it.each<[string, Uint8Array]>([
    ["is corrupt", new Uint8Array([1, 2, 3])],
    ["has no page", buildPdf([])],
  ])("reports a file that %s", async (_, bytes) => {
    expect(await readPdf(bytes)).toMatchObject({
      ok: false,
      error: { code: "unreadable-pdf" },
    });
  });
});
