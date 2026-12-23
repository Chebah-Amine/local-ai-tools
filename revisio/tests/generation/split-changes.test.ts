import { describe, expect, it } from "vitest";
import {
  addFile,
  answerWith,
  book,
  chapters,
  claude,
  cuts,
  deck,
  errors,
  F,
  firstSplit,
  type Part,
  parts,
  rawCourse,
  readCourse,
  removeFile,
  request,
  run,
  settings,
  slideIdsOf,
} from "../fixtures/split-course.ts";

describe("unchanged slides (E01-REQ-09, INV-11)", () => {
  it.each([
    ["re-saved", () => addFile(F, deck("ABCDEF", { offset: 40 }))],
    ["completed inside a chapter", () => book("ABXCDEYF")],
  ])("keep identifier and chapter when the file is %s", async (_, change) => {
    await firstSplit();
    const before = await slideIdsOf("un");
    await change();

    expect(await run()).toBe(0);
    expect(errors).toEqual([]);

    expect(claude.requests).toEqual([]);
    expect(await slideIdsOf("un")).toEqual(
      expect.arrayContaining(before ?? []),
    );
    expect((await readCourse()).chapters.map((item) => item.id)).toEqual([
      "un",
      "deux",
    ]);
  });

  it("is joined by inserted and modified slides of a chapter", async () => {
    await firstSplit();
    await book("AXCDEF");

    expect(await run()).toBe(0);

    expect(claude.requests).toEqual([]);
    expect(await chapters()).toEqual([
      ["un", F, [1, 2, 3]],
      ["deux", F, [4, 5, 6]],
    ]);
    const [document] = (await readCourse()).documents;
    expect(document?.removed).toMatchObject([{ position: 2, chapter: "un" }]);
  });

  it("writes nothing on the next run", async () => {
    await firstSplit();
    await book("ABXCDEF");
    await run();
    const before = await rawCourse();

    expect(await run()).toBe(0);

    expect(await rawCourse()).toBe(before);
  });
});

describe("slides added at the edges (E01-REQ-09)", () => {
  it("sends only them, in one call, and leaves the other chapters", async () => {
    await firstSplit();
    await book("XABCYDEFZW");
    answerWith(
      parts(
        { run: 1, firstSlide: 1, chapter: "un" },
        { run: 2, firstSlide: 5, chapter: "deux" },
        { run: 3, firstSlide: 9, chapter: "deux" },
        { run: 3, firstSlide: 10, title: "Trois" },
      ),
    );

    expect(await run()).toBe(0);

    expect(claude.requests).toHaveLength(1);
    expect(
      request(0).runs.map(
        (item: { slides: { title: string }[]; candidates: object[] }) => [
          item.slides.map((slide) => slide.title).join(""),
          item.candidates,
        ],
      ),
    ).toEqual([
      ["X", [{ chapter: "un", title: "Un", place: "next" }]],
      [
        "Y",
        [
          { chapter: "un", title: "Un", place: "previous" },
          { chapter: "deux", title: "Deux", place: "next" },
        ],
      ],
      ["ZW", [{ chapter: "deux", title: "Deux", place: "previous" }]],
    ]);
    expect(await chapters()).toEqual([
      ["un", F, [1, 2, 3, 4]],
      ["deux", F, [5, 6, 7, 8, 9]],
      ["trois", F, [10]],
    ]);
  });

  it.each<[string, Part[], RegExp]>([
    ["no part", [], /doit commencer à la diapo 7/],
    [
      "an unknown run",
      [{ run: 9, firstSlide: 7, title: "x" }],
      /Suite 9 : inconnue/,
    ],
    [
      "a slide outside the run",
      [
        { run: 1, firstSlide: 7, title: "x" },
        { run: 1, firstSlide: 2, title: "y" },
      ],
      /pas dans la suite/,
    ],
    [
      "cuts that do not increase",
      [
        { run: 1, firstSlide: 7, title: "x" },
        { run: 1, firstSlide: 7, title: "y" },
      ],
      /croissante/,
    ],
    [
      "both a chapter and a title",
      [{ run: 1, firstSlide: 7, chapter: "deux", title: "x" }],
      /soit `chapter`, soit `title`/,
    ],
    ["neither", [{ run: 1, firstSlide: 7 }], /soit `chapter`/],
    ["an empty title", [{ run: 1, firstSlide: 7, title: " " }], /titre vide/],
    [
      "another chapter",
      [{ run: 1, firstSlide: 7, chapter: "un" }],
      /pas un candidat/,
    ],
    [
      "the previous chapter after a new one",
      [
        { run: 1, firstSlide: 7, title: "x" },
        { run: 1, firstSlide: 8, chapter: "deux" },
      ],
      /qu'en tête/,
    ],
  ])("asks for a repair of %s", async (_, faulty, defect) => {
    await firstSplit();
    await book("ABCDEFXY");
    answerWith(
      parts(...faulty),
      parts({ run: 1, firstSlide: 7, chapter: "deux" }),
    );

    expect(await run()).toBe(0);

    expect(claude.requests).toHaveLength(2);
    expect(request(1).defects.join(" ")).toMatch(defect);
    expect(await chapters()).toMatchObject([{}, ["deux", F, [4, 5, 6, 7, 8]]]);
  });
});

describe("documents (E01-REQ-09)", () => {
  it("detects the chapters of a new document only", async () => {
    await firstSplit();
    await book("GH", "Livre 2.pptx");
    answerWith(cuts([1, "Un", 2]));

    expect(await run()).toBe(0);

    expect(claude.requests).toHaveLength(1);
    expect(request(0).documents).toMatchObject([{ document: 2 }]);
    expect(await chapters()).toEqual([
      ["un", F, [1, 2, 3]],
      ["deux", F, [4, 5, 6]],
      ["un-2", "Livre 2.pptx", [1, 2]],
    ]);
  });

  it("follows a renamed file that shares most of its slides", async () => {
    await firstSplit();
    await removeFile(F);
    await book("AXCDEF", "Autre.pptx");

    expect(await run()).toBe(0);

    expect(claude.requests).toEqual([]);
    expect(await chapters()).toEqual([
      ["un", "Autre.pptx", [1, 2, 3]],
      ["deux", "Autre.pptx", [4, 5, 6]],
    ]);
    expect((await readCourse()).documents.map((item) => item.file)).toEqual([
      "Autre.pptx",
    ]);
  });

  it("follows shifted names", async () => {
    await firstSplit();
    await book("ABCDEF", "Livre 2.pptx");
    await book("GH");
    answerWith(cuts([1, "Zéro"]));

    expect(await run()).toBe(0);

    expect(claude.requests).toHaveLength(1);
    expect(request(0).documents).toMatchObject([{ document: 1 }]);
    expect(await chapters()).toEqual([
      ["zero", F, [1, 2]],
      ["un", "Livre 2.pptx", [1, 2, 3]],
      ["deux", "Livre 2.pptx", [4, 5, 6]],
    ]);
  });
});

describe("files merged or replaced (E01-REQ-09, INV-11)", () => {
  /** « ABC » in `un`, « GHIJK » in `deux`, one book each. */
  async function twoBooks() {
    await book("ABC");
    await book("GHIJK", "Livre 2.pptx");
    answerWith(cuts([1, "Un"], [1, "Deux", 2]));
    expect(await run()).toBe(0);
    claude.requests.length = 0;
  }
  const shelved = `${F} (retiré)`;

  it("keeps the slides of both files when one takes in the other", async () => {
    await twoBooks();
    const before = await slideIdsOf("un");
    await removeFile("Livre 2.pptx");
    await book("ABXGHIJK");
    answerWith(parts({ run: 1, firstSlide: 3, chapter: "un" }));

    expect(await run()).toBe(0);

    expect(await chapters()).toEqual([
      ["un", F, [1, 2, 3]],
      ["deux", F, [4, 5, 6, 7, 8]],
    ]);
    expect((await slideIdsOf("un"))?.slice(0, 2)).toEqual(before?.slice(0, 2));
  });

  it("keeps the slides of both files when a new file takes them in", async () => {
    await twoBooks();
    const before = await slideIdsOf("un");
    await removeFile(F);
    await removeFile("Livre 2.pptx");
    await book("ABXGHIJK", "Tout.pptx");
    answerWith(parts({ run: 1, firstSlide: 3, chapter: "un" }));

    expect(await run()).toBe(0);

    expect(await chapters()).toEqual([
      ["un", "Tout.pptx", [1, 2, 3]],
      ["deux", "Tout.pptx", [4, 5, 6, 7, 8]],
    ]);
    expect((await slideIdsOf("un"))?.slice(0, 2)).toEqual(before?.slice(0, 2));
  });

  it("keeps a gone document apart from the file that takes its name", async () => {
    await twoBooks();
    const before = await slideIdsOf("un");
    await removeFile("Livre 2.pptx");
    await book("GHIJK");

    expect(await run()).toBe(0);
    expect(await run()).toBe(0);

    expect(claude.requests).toEqual([]);
    expect(await chapters()).toEqual([
      ["deux", F, [1, 2, 3, 4, 5]],
      ["un", shelved, []],
    ]);

    await book("GHIJKZ");
    answerWith(parts({ run: 1, firstSlide: 6, chapter: "deux" }));
    expect(await run()).toBe(0);
    expect(request(0).runs[0].candidates).toEqual([
      { chapter: "deux", title: "Deux", place: "previous" },
    ]);

    await book("ABC", "Retour.pptx");
    expect(await run()).toBe(0);
    expect(claude.requests).toHaveLength(1);
    expect(await slideIdsOf("un")).toEqual(before);
  });

  it("keeps the applied ranges of a gone document apart", async () => {
    await book("ABC");
    await book("GHIJK", "Livre 2.pptx");
    await settings(F, ["Un", 1, 3]);
    await run();
    claude.requests.length = 0;
    await removeFile("Livre 2.pptx");
    await book("GHIJK");

    expect(await run()).toBe(0);
    expect(await run()).toBe(0);

    expect(claude.requests).toEqual([]);
    expect((await readCourse()).ranges).toMatchObject([
      { document: shelved, chapter: "un" },
    ]);
  });
});
