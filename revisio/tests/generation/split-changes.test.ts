import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { courseSchema } from "../../src/format/course.ts";
import { courseStatusSchema } from "../../src/format/status.ts";
import {
  type GenerateContext,
  generate,
} from "../../src/generation/generate.ts";
import { type Answer, fakeClaude, testConfig } from "../fixtures/claude.ts";
import { buildPptx, type DeckOptions, fakeRenderer } from "../fixtures/pptx.ts";

let root: string;
let logs: string[];
let errors: string[];
let claude: ReturnType<typeof fakeClaude>;
let context: GenerateContext;

const folder = () => join(context.coursesDir, "Mon cours");

async function addFile(file: string, content: Uint8Array | string) {
  await mkdir(folder(), { recursive: true });
  await writeFile(join(folder(), file), content);
}

/** A presentation with one slide per letter. */
const deck = (letters: string, options?: DeckOptions) =>
  buildPptx(
    [...letters].map((letter) => ({
      title: letter,
      body: [`Texte ${letter}`],
    })),
    options,
  );
const book = (letters: string, file = "Livre 1.pptx") =>
  addFile(file, deck(letters));
const removeFile = (file: string) => rm(join(folder(), file));

const settings = (file: string, ...chapters: [string, number, number][]) =>
  addFile(
    "revisio.json",
    JSON.stringify({
      documents: [
        {
          file,
          chapters: chapters.map(([title, firstSlide, lastSlide]) => ({
            title,
            firstSlide,
            lastSlide,
          })),
        },
      ],
    }),
  );

const cuts = (
  ...items: [firstSlide: number, title: string, document?: number][]
): Answer => ({
  value: {
    chapters: items.map(([firstSlide, title, document = 1]) => ({
      document,
      firstSlide,
      title,
    })),
  },
});

type Part = {
  run: number;
  firstSlide: number;
  chapter?: string;
  title?: string;
};
const parts = (...items: Part[]): Answer => ({ value: { parts: items } });

const answerWith = (...answers: Answer[]) => {
  claude = fakeClaude(...answers);
  context = { ...context, claude };
};

const run = (...options: string[]) => {
  logs.length = 0;
  errors.length = 0;
  return generate(["mon-cours", "--split-only", ...options], context);
};

const contentFile = (file: string) =>
  join(context.contentDir, "mon-cours", file);
const rawCourse = () => readFile(contentFile("course.json"), "utf8");
const readCourse = async () =>
  courseSchema.parse(JSON.parse(await rawCourse()));
const readStatus = async () =>
  courseStatusSchema.parse(
    JSON.parse(await readFile(contentFile("course.status.json"), "utf8")),
  );
const request = (index: number) =>
  JSON.parse(claude.requests[index]?.input ?? "");

/** Identifier, document and slide positions of each chapter. */
async function chapters() {
  const course = await readCourse();
  return course.chapters.map((chapter) => {
    const slides = course.documents.find(
      (item) => item.file === chapter.document,
    )?.slides;
    return [
      chapter.id,
      chapter.document,
      chapter.slides.map(
        (id) => slides?.find((slide) => slide.id === id)?.position,
      ),
    ];
  });
}

const slideIdsOf = async (chapter: string) =>
  (await readCourse()).chapters.find((item) => item.id === chapter)?.slides;

/** Splits « ABCDEF » into `un` (ABC) and `deux` (DEF), with one call. */
async function firstSplit() {
  await book("ABCDEF");
  answerWith(cuts([1, "Un"], [4, "Deux"]));
  expect(await run()).toBe(0);
  claude.requests.length = 0;
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "revisio-changes-"));
  logs = [];
  errors = [];
  claude = fakeClaude();
  context = {
    coursesDir: join(root, "cours"),
    workDir: join(root, "work"),
    contentDir: join(root, "content"),
    claude,
    config: testConfig,
    renderer: fakeRenderer,
    notifier: { notify: async () => ({ ok: true }) },
    log: (message) => logs.push(message),
    logError: (message) => errors.push(message),
  };
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const F = "Livre 1.pptx";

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

describe("retired chapters (E01-REQ-09)", () => {
  it("names them on every run and keeps them", async () => {
    await firstSplit();
    await book("ABC");

    expect(await run()).toBe(0);
    expect(await run()).toBe(0);

    expect(claude.requests).toEqual([]);
    expect(logs.slice(-4)).toEqual([
      "Chapitres : 1",
      `- Un [un] : « ${F} », diapos 1 à 3`,
      "Chapitres retirés : 1",
      `- Deux [deux] : « ${F} »`,
    ]);
    expect((await readCourse()).chapters[1]).toMatchObject({
      id: "deux",
      slides: [],
    });
  });

  it("keeps a removed document until it comes back", async () => {
    await firstSplit();
    await book("GH", "Livre 2.pptx");
    await run();
    claude.requests.length = 0;
    const before = await readCourse();
    await removeFile("Livre 2.pptx");
    await run();
    expect((await readCourse()).documents[1]).toMatchObject({
      file: "Livre 2.pptx",
      slides: [],
    });
    await book("GH", "Retour.pptx");

    expect(await run()).toBe(0);

    expect(claude.requests).toEqual([]);
    const after = await readCourse();
    expect(after.documents.map((item) => item.file)).toEqual([
      F,
      "Retour.pptx",
    ]);
    expect(after.documents[1]?.slides).toEqual(before.documents[1]?.slides);
    expect(after.chapters.map((item) => item.slides)).toEqual(
      before.chapters.map((item) => item.slides),
    );
  });

  it("revives one whose slides all come back in order", async () => {
    await firstSplit();
    const before = await readCourse();
    await book("ABC");
    await run();
    await book("ABCDEF");

    expect(await run()).toBe(0);

    expect(claude.requests).toEqual([]);
    expect(await readCourse()).toEqual(before);
  });

  it("keeps the identifiers of a chapter moved before another", async () => {
    await firstSplit();
    const before = (await readCourse()).chapters;
    await book("DEFABC");

    expect(await run()).toBe(0);

    expect(claude.requests).toEqual([]);
    const after = (await readCourse()).chapters;
    expect(after).toEqual([before[1], before[0]]);
  });

  it("never gives a new slide the identifier of a returning one", async () => {
    await firstSplit();
    await book("ABC");
    await run();
    await book("ABCDEFD");
    answerWith(parts({ run: 1, firstSlide: 7, chapter: "deux" }));

    expect(await run()).toBe(0);

    const ids = (await slideIdsOf("deux")) ?? [];
    expect(ids).toHaveLength(4);
    expect(ids[3]).toBe(`${ids[0]}-2`);
  });

  it("does not revive one whose slides moved to another chapter", async () => {
    await firstSplit();
    answerWith(cuts([1, "Tout"]));
    await run("--resplit");
    await book("ABC");
    await run();
    await book("ABCDEF");
    answerWith(parts({ run: 1, firstSlide: 4, chapter: "un" }));

    expect(await run()).toBe(0);

    expect(claude.requests).toHaveLength(1);
    expect(await chapters()).toEqual([
      ["un", F, [1, 2, 3, 4, 5, 6]],
      ["deux", F, []],
    ]);
  });

  it("treats a partial return as added slides", async () => {
    await firstSplit();
    const former = await slideIdsOf("deux");
    await book("ABC");
    await run();
    await book("ABCDE");
    answerWith(parts({ run: 1, firstSlide: 4, chapter: "deux" }));

    expect(await run()).toBe(0);

    expect(claude.requests).toHaveLength(1);
    expect(request(0).runs[0].candidates).toContainEqual({
      chapter: "deux",
      title: "Deux",
      place: "empty",
    });
    expect(await slideIdsOf("deux")).toEqual(
      former?.slice(0, 2).map((id) => `${id}-2`),
    );
  });
});

describe("--resplit (E01-REQ-09)", () => {
  it("gives each identifier once, by the largest overlap", async () => {
    await firstSplit();
    answerWith(cuts([1, "Début"], [3, "Milieu"], [4, "Fin"]));

    expect(await run("--resplit")).toBe(0);

    expect(await chapters()).toEqual([
      ["un", F, [1, 2]],
      ["milieu", F, [3]],
      ["deux", F, [4, 5, 6]],
    ]);
    expect((await readCourse()).chapters[0]?.title).toBe("Début");
    expect(await readStatus()).toMatchObject({ fullSplitStart: 1 });
    expect((await readStatus()).calls).toHaveLength(2);
  });

  it("retires a former chapter that nothing takes back", async () => {
    await firstSplit();
    answerWith(cuts([1, "Tout"]));

    expect(await run("--resplit")).toBe(0);

    expect(await chapters()).toEqual([
      ["un", F, [1, 2, 3, 4, 5, 6]],
      ["deux", F, []],
    ]);
  });

  it("refuses a range it cannot apply", async () => {
    await book("ABCDEF");
    await settings(F, ["Un", 1, 6]);
    await run();
    await removeFile(F);
    await book("ABCDEF", "Autre.pptx");

    expect(await run("--resplit")).toBe(1);

    expect(errors[0]).toMatch(/fichier inconnu « Livre 1\.pptx »/);
  });

  it("keeps the previous split on failure", async () => {
    await firstSplit();
    const before = await rawCourse();
    answerWith({ error: { code: "claude-failed", message: "boum" } });

    expect(await run("--resplit")).toBe(1);

    expect(await rawCourse()).toBe(before);
    expect(await readStatus()).toMatchObject({
      state: "failed",
      pendingDocuments: [F],
    });
    expect((await readStatus()).fullSplitStart).toBeUndefined();
  });
});

describe("changed ranges (E01-REQ-09)", () => {
  it("splits that document again when a range is added", async () => {
    await firstSplit();
    await book("GH", "Livre 2.pptx");
    await run();
    await settings(F, ["Choisi", 3, 4]);
    answerWith(cuts([1, "Un"], [3, "x"], [5, "Deux"]));

    expect(await run()).toBe(0);

    expect(request(0).documents).toMatchObject([{ document: 1 }]);
    expect(request(0).documents).toHaveLength(1);
    expect(await chapters()).toEqual([
      ["un", F, [1, 2]],
      ["choisi", F, [3, 4]],
      ["deux", F, [5, 6]],
      ["chapitre-livre-2-pptx", "Livre 2.pptx", [1, 2]],
    ]);
  });

  it("makes no call when the ranges cover the document", async () => {
    await firstSplit();
    await settings(F, ["A", 1, 2], ["B", 3, 6]);

    expect(await run()).toBe(0);

    expect(claude.requests).toEqual([]);
    expect(await chapters()).toEqual([
      ["un", F, [1, 2]],
      ["deux", F, [3, 4, 5, 6]],
    ]);
  });

  it("splits the document again when a range is removed", async () => {
    await book("ABCDEF");
    await settings(F, ["Un", 1, 3], ["Deux", 4, 6]);
    await run();
    await removeFile("revisio.json");
    answerWith(cuts([1, "Tout"]));

    expect(await run()).toBe(0);

    expect(claude.requests).toHaveLength(1);
    expect((await readCourse()).ranges).toEqual([]);
  });

  it("fails without any call on a range out of bounds", async () => {
    await firstSplit();
    const before = await rawCourse();
    await settings(F, ["x", 1, 9]);

    expect(await run()).toBe(1);

    expect(claude.requests).toEqual([]);
    expect(errors[0]).toMatch(/hors des diapos 1 à 6/);
    expect(await rawCourse()).toBe(before);
    expect((await readStatus()).pendingDocuments).toEqual([F]);
  });
});

describe("ranges left as they were (E01-REQ-09)", () => {
  const applied = async () => {
    await book("ABCDEF");
    await settings(F, ["Un", 1, 3], ["Deux", 4, 6]);
    await run();
  };

  it.each([
    ["shifted", "XABCDEF"],
    ["out of bounds", "ABCD"],
  ])("are not applied again when %s; titles follow", async (_, letters) => {
    await applied();
    await book(letters);
    await settings(F, ["Premier", 1, 3], ["Second", 4, 6]);
    answerWith(parts({ run: 1, firstSlide: 1, chapter: "un" }));

    expect(await run()).toBe(0);

    expect((await readCourse()).chapters.map((item) => item.title)).toEqual([
      "Premier",
      "Second",
    ]);
  });

  it.each([F, "Autre.pptx"])(
    "follow a renamed file when revisio.json names « %s »",
    async (named) => {
      await applied();
      await removeFile(F);
      await book("ABCDEF", "Autre.pptx");
      await settings(named, ["Un", 1, 3], ["Deux", 4, 6]);

      expect(await run()).toBe(0);
      expect(await run()).toBe(0);

      expect(claude.requests).toEqual([]);
      expect(await chapters()).toEqual([
        ["un", "Autre.pptx", [1, 2, 3]],
        ["deux", "Autre.pptx", [4, 5, 6]],
      ]);
    },
  );
});

describe("revisio.json renamed after its file (E01-REQ-09)", () => {
  it("is not a change of ranges", async () => {
    await book("ABCDEF");
    await settings(F, ["Un", 1, 3], ["Deux", 4, 6]);
    await run();
    await removeFile(F);
    await book("ABCDEF", "Autre.pptx");
    await run();
    await settings("Autre.pptx", ["Un", 1, 3], ["Deux", 4, 6]);

    expect(await run()).toBe(0);

    expect(claude.requests).toEqual([]);
    expect((await readCourse()).ranges).toMatchObject([
      { document: "Autre.pptx" },
      { document: "Autre.pptx" },
    ]);
  });
});

describe("failed calls (E01-REQ-09)", () => {
  it.each<[string, Answer[]]>([
    ["is_error", [{ error: { code: "claude-failed", message: "boum" } }]],
    ["a refused placement", [parts(), parts(), parts()]],
  ])("keep course.json intact on %s", async (_, answers) => {
    await firstSplit();
    const before = await rawCourse();
    await book("ABCDEFX");
    answerWith(...answers);

    expect(await run()).toBe(1);

    expect(await rawCourse()).toBe(before);
    expect(errors.join(" ")).toContain("Découpage échoué.");
    expect(await readStatus()).toMatchObject({
      state: "failed",
      pendingDocuments: [F],
    });
    expect((await readStatus()).calls).toHaveLength(1 + answers.length);
  });
});
