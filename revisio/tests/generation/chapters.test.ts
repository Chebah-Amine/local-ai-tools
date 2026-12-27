import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { courseSchema } from "../../src/format/course.ts";
import { courseStatusSchema } from "../../src/format/status.ts";
import { createClaudeClient } from "../../src/generation/adapters/claude.ts";
import { chapterIds, slideIds } from "../../src/generation/checks/chapters.ts";
import {
  type GenerateContext,
  generate,
} from "../../src/generation/generate.ts";
import {
  type Answer,
  fakeClaude,
  fakeCodeVersion,
  testConfig,
} from "../fixtures/claude.ts";
import { fakeDiagramRenderer } from "../fixtures/diagram-renderer.ts";
import { buildPptx, fakeRenderer } from "../fixtures/pptx.ts";

let root: string;
let logs: string[];
let errors: string[];
let sent: string[];
let claude: ReturnType<typeof fakeClaude>;
let context: GenerateContext;

const deck = (...titles: string[]) =>
  buildPptx(titles.map((title) => ({ title, body: [`Texte ${title}`] })));
const sixSlides = () => deck("A", "B", "C", "D", "E", "F");

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "revisio-chapters-"));
  logs = [];
  errors = [];
  sent = [];
  claude = fakeClaude();
  context = {
    coursesDir: join(root, "cours"),
    workDir: join(root, "work"),
    contentDir: join(root, "content"),
    claude,
    config: testConfig,
    renderer: fakeRenderer,
    diagramRenderer: fakeDiagramRenderer(),
    codeVersion: fakeCodeVersion,
    notifier: {
      notify: async (_, text) => {
        sent.push(text);
        return { ok: true };
      },
    },
    log: (message) => logs.push(message),
    logError: (message) => errors.push(message),
  };
  await addFile("Livre 1.pptx", sixSlides());
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

async function addFile(file: string, content: Uint8Array | string) {
  const folder = join(context.coursesDir, "Mon cours");
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, file), content);
}

const settings = (value: unknown) =>
  addFile(
    "revisio.json",
    typeof value === "string" ? value : JSON.stringify(value),
  );

const ranges = (
  ...chapters: [title: string, firstSlide: number, lastSlide: number][]
) => ({
  documents: [
    {
      file: "Livre 1.pptx",
      chapters: chapters.map(([title, firstSlide, lastSlide]) => ({
        title,
        firstSlide,
        lastSlide,
      })),
    },
  ],
});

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

const answerWith = (...answers: Answer[]) => {
  claude = fakeClaude(...answers);
  context = { ...context, claude };
};

const run = (...options: string[]) => {
  logs.length = 0;
  errors.length = 0;
  sent.length = 0;
  // The notes that follow the split are tested in notes.test.ts
  return generate(["mon-cours", "--split-only", ...options], context);
};

const contentFile = (file: string) =>
  join(context.contentDir, "mon-cours", file);

const readCourse = async () =>
  courseSchema.parse(
    JSON.parse(await readFile(contentFile("course.json"), "utf8")),
  );

const readStatus = async () =>
  courseStatusSchema.parse(
    JSON.parse(await readFile(contentFile("course.status.json"), "utf8")),
  );

/** Title and slide positions of each chapter. */
async function chapters() {
  const course = await readCourse();
  return course.chapters.map((chapter) => {
    const slides = course.documents.find(
      (item) => item.file === chapter.document,
    )?.slides;
    return [
      chapter.title,
      chapter.slides.map(
        (id) => slides?.find((slide) => slide.id === id)?.position,
      ),
    ];
  });
}

async function expectSplitFailure(reason: RegExp) {
  expect(errors[0]).toMatch(reason);
  expect(sent).toEqual([
    "Revisio : échec pour « mon-cours ». Exécution interrompue, supports échoués : 0. Découpage échoué.",
  ]);
  expect(await readStatus()).toMatchObject({
    state: "failed",
    reason: expect.stringMatching(reason),
  });
}

describe("chapter detection (E01-REQ-06)", () => {
  it("writes the three proposed chapters after one call", async () => {
    answerWith(cuts([1, "Intro"], [3, "Boucles"], [5, "Stocks"]));

    expect(await run()).toBe(0);

    expect(claude.requests).toHaveLength(1);
    expect(await chapters()).toEqual([
      ["Intro", [1, 2]],
      ["Boucles", [3, 4]],
      ["Stocks", [5, 6]],
    ]);
    const course = await readCourse();
    expect(course).toMatchObject({
      slug: "mon-cours",
      title: "Mon cours",
      language: "fr",
    });
    expect(course.chapters.map((chapter) => chapter.id)).toEqual([
      "intro",
      "boucles",
      "stocks",
    ]);
    expect(await readStatus()).toMatchObject({
      state: "ready",
      pendingDocuments: [],
      calls: [{ support: "course", step: "chapters" }],
    });
    expect(errors).toEqual([]);
  });

  it("sends the outline of the documents, from the work folder", async () => {
    await addFile(
      "Livre 2.pptx",
      buildPptx([{ title: "Long", body: ["x".repeat(500)] }]),
    );

    expect(await run()).toBe(0);

    const [request] = claude.requests;
    expect(request).toMatchObject({
      step: "chapters",
      support: "course",
      cwd: join(context.workDir, "mon-cours"),
      settings: {
        model: "opus",
        effort: "medium",
        maxTurns: 20,
        timeoutMs: 900_000,
      },
    });
    const input = JSON.parse(request?.input ?? "");
    expect(input.documents).toMatchObject([
      { document: 1, file: "Livre 1.pptx" },
      { document: 2, file: "Livre 2.pptx" },
    ]);
    expect(input.documents[1].slides[0]).toMatchObject({
      position: 1,
      title: "Long",
    });
    expect(input.documents[1].slides[0].text).toHaveLength(200);
  });

  it.each<[string, Answer, RegExp]>([
    ["a slide outside any chapter", cuts([2, "A"]), /diapo 1 n'est dans aucun/],
    [
      "cuts that do not increase",
      cuts([1, "A"], [4, "B"], [3, "C"]),
      /croissante/,
    ],
    ["a repeated cut", cuts([1, "A"], [1, "B"]), /croissante/],
    ["a cut that does not exist", cuts([1, "A"], [9, "B"]), /diapo 9 n'existe/],
    ["an empty title", cuts([1, "  "]), /titre vide/],
    [
      "an unknown document",
      cuts([1, "A"], [1, "B", 7]),
      /Document 7 : inconnu/,
    ],
    ["a document without chapter", cuts(), /aucun chapitre/],
  ])("asks for a repair of %s", async (_, faulty, defect) => {
    answerWith(faulty, cuts([1, "Tout"]));

    expect(await run()).toBe(0);

    expect(claude.requests).toHaveLength(2);
    const repair = JSON.parse(claude.requests[1]?.input ?? "");
    expect(repair.defects.join(" ")).toMatch(defect);
    expect(repair.refusedAnswer).toEqual("value" in faulty && faulty.value);
    expect(repair.documents).toHaveLength(1);
    expect((await readStatus()).calls).toHaveLength(2);
  });

  it("fails after the third faulty answer (E01-REQ-10)", async () => {
    answerWith(cuts(), cuts(), cuts());

    expect(await run()).toBe(1);

    expect(claude.requests).toHaveLength(3);
    await expectSplitFailure(/après 2 réparations.*aucun chapitre/);
    expect((await readStatus()).calls).toHaveLength(3);
    await expect(readCourse()).rejects.toThrow(/ENOENT/);
  });
});

describe("ranges of revisio.json (E01-REQ-07)", () => {
  it("splits without any call when the ranges cover every slide", async () => {
    await settings({
      title: "Dynamique",
      language: "en",
      ...ranges(["Fin", 4, 6], ["Début", 1, 3]),
    });

    expect(await run()).toBe(0);

    expect(claude.requests).toEqual([]);
    expect(await chapters()).toEqual([
      ["Début", [1, 2, 3]],
      ["Fin", [4, 5, 6]],
    ]);
    expect(await readCourse()).toMatchObject({
      title: "Dynamique",
      language: "en",
    });
    expect(await readStatus()).toMatchObject({ state: "ready", calls: [] });
  });

  it("keeps a partial range as an exact chapter with its title", async () => {
    await settings(ranges(["Boucles", 3, 4]));
    answerWith(cuts([1, "Intro"], [3, "Autre titre"], [5, "Stocks"]));

    expect(await run()).toBe(0);

    expect(JSON.parse(claude.requests[0]?.input ?? "").imposedChapters).toEqual(
      [{ document: 1, title: "Boucles", firstSlide: 3, lastSlide: 4 }],
    );
    expect(await chapters()).toEqual([
      ["Intro", [1, 2]],
      ["Boucles", [3, 4]],
      ["Stocks", [5, 6]],
    ]);
  });

  it("sends only the documents left to split", async () => {
    await addFile("Livre 2.pptx", deck("G", "H"));
    await settings(ranges(["Tout le livre", 1, 6]));

    expect(await run()).toBe(0);

    const input = JSON.parse(claude.requests[0]?.input ?? "");
    expect(input.documents).toMatchObject([{ document: 2 }]);
    expect(input.imposedChapters).toEqual([]);
    expect(await chapters()).toEqual([
      ["Tout le livre", [1, 2, 3, 4, 5, 6]],
      ["Chapitre Livre 2.pptx", [1, 2]],
    ]);
  });

  it.each<[string, Answer, RegExp]>([
    ["cuts it", cuts([1, "A"], [3, "B"], [4, "C"], [5, "D"]), /est coupée/],
    ["extends it", cuts([1, "A"], [3, "B"], [6, "C"]), /est étendue/],
    ["does not start it", cuts([1, "A"], [5, "B"]), /doit commencer/],
  ])("refuses a proposal that %s", async (_, faulty, defect) => {
    await settings(ranges(["Boucles", 3, 4]));
    answerWith(faulty, cuts([1, "Intro"], [3, "Boucles"], [5, "Stocks"]));

    expect(await run()).toBe(0);

    const repair = JSON.parse(claude.requests[1]?.input ?? "");
    expect(repair.defects.join(" ")).toMatch(defect);
  });

  it.each<[string, unknown, RegExp]>([
    ["broken JSON", "{", /JSON invalide/],
    ["an unknown field", { titre: "x" }, /titre/],
    [
      "a missing field",
      { documents: [{ file: "Livre 1.pptx", chapters: [{ title: "x" }] }] },
      /firstSlide/,
    ],
    ["an unknown file", { documents: [{ file: "x.pptx" }] }, /fichier inconnu/],
    [
      "a file given twice",
      { documents: [{ file: "Livre 1.pptx" }, { file: "Livre 1.pptx" }] },
      /deux fois/,
    ],
    ["a range out of bounds", ranges(["x", 1, 7]), /hors des diapos 1 à 6/],
    ["a reversed range", ranges(["x", 4, 2]), /hors des diapos/],
    ["overlapping ranges", ranges(["x", 1, 3], ["y", 3, 6]), /chevauche/],
  ])("fails without any call on %s", async (_, value, reason) => {
    await settings(value);

    expect(await run()).toBe(1);

    expect(claude.requests).toEqual([]);
    await expectSplitFailure(reason);
    expect((await readStatus()).pendingDocuments).toEqual(["Livre 1.pptx"]);
    await expect(readCourse()).rejects.toThrow(/ENOENT/);
  });

  it("accepts a byte order mark", async () => {
    await settings(`\uFEFF${JSON.stringify({ title: "Titre" })}`);

    expect(await run()).toBe(0);

    expect((await readCourse()).title).toBe("Titre");
  });
});

describe("frozen split (E01-REQ-08)", () => {
  const files = async () =>
    Promise.all(
      ["course.json", "course.status.json"].map((file) =>
        readFile(contentFile(file), "utf8"),
      ),
    );

  it("reads it again without any call", async () => {
    await run();
    const before = await files();

    expect(await run()).toBe(0);

    expect(claude.requests).toHaveLength(1);
    expect(await files()).toEqual(before);
  });

  it("updates titles and language, keeping the identifiers", async () => {
    await settings(ranges(["Début", 1, 3], ["Fin", 4, 6]));
    await run();
    const before = await readCourse();
    await settings({
      title: "Nouveau",
      language: "en",
      ...ranges(["Start", 1, 3], ["End", 4, 6]),
    });

    expect(await run()).toBe(0);

    expect(claude.requests).toEqual([]);
    const after = await readCourse();
    expect(after).toMatchObject({ title: "Nouveau", language: "en" });
    expect(after.chapters).toMatchObject([
      { id: "debut", title: "Start" },
      { id: "fin", title: "End" },
    ]);
    expect(after.documents).toEqual(before.documents);
  });

  it("shows the chapters and their ranges", async () => {
    answerWith(cuts([1, "Intro"], [3, "Suite"]));

    expect(await run()).toBe(0);

    expect(logs.slice(-3)).toEqual([
      "Chapitres : 2",
      "- Intro [intro] : « Livre 1.pptx », diapos 1 à 2",
      "- Suite [suite] : « Livre 1.pptx », diapos 3 à 6",
    ]);
  });
});

describe("presentation without slides", () => {
  it("is read again on the next run", async () => {
    await addFile("Livre 1.pptx", buildPptx([]));

    expect(await run()).toBe(0);
    expect(await run()).toBe(0);

    expect(claude.requests).toEqual([]);
    expect((await readCourse()).documents).toEqual([
      { file: "Livre 1.pptx", slides: [], removed: [] },
    ]);
  });
});

describe("split failures (E01-REQ-10)", () => {
  it.each(["claude-failed", "invalid-output", "claude-timeout"] as const)(
    "records %s and writes no course",
    async (code) => {
      answerWith({ error: { code, message: "boum" } });

      expect(await run()).toBe(1);

      expect(claude.requests).toHaveLength(1);
      await expectSplitFailure(/boum/);
      expect(await readStatus()).toMatchObject({
        pendingDocuments: ["Livre 1.pptx"],
        calls: [{ outputTokens: 100 }],
      });
      await expect(readCourse()).rejects.toThrow(/ENOENT/);
    },
  );

  it("keeps each call before the next one is made (E01-REQ-25)", async () => {
    answerWith(cuts(), cuts([1, "Tout"]));
    const seen: unknown[] = [];
    const { ask } = claude;
    claude.ask = async (request) => {
      seen.push(await readStatus().catch(() => undefined));
      return ask(request);
    };

    await run();

    expect(seen[1]).toMatchObject({
      state: "failed",
      calls: [{ outputTokens: 100 }],
    });
  });

  it("records an absent executable as an unknown count", async () => {
    context = {
      ...context,
      claude: createClaudeClient({ executable: join(root, "absent.exe") }),
    };

    expect(await run()).toBe(1);

    await expectSplitFailure(/introuvable/);
    expect((await readStatus()).calls).toMatchObject([
      { outputTokens: 0, unknown: true },
    ]);
  });

  it("adds the calls of each attempt to the previous ones (E01-REQ-25)", async () => {
    answerWith(
      { error: { code: "claude-failed", message: "boum" } },
      cuts(),
      cuts([1, "Tout"]),
    );
    await run();

    expect(await run()).toBe(0);

    expect(await readStatus()).toMatchObject({ state: "ready" });
    expect((await readStatus()).calls).toHaveLength(3);
  });

  it("keeps the split intact when revisio.json is broken", async () => {
    await run();
    const before = await readFile(contentFile("course.json"), "utf8");
    await settings("{");

    expect(await run()).toBe(1);

    expect(claude.requests).toHaveLength(1);
    await expectSplitFailure(/JSON invalide/);
    expect(await readStatus()).toMatchObject({
      pendingDocuments: [],
      calls: [{}],
    });
    expect(await readFile(contentFile("course.json"), "utf8")).toBe(before);
  });

  it.each([
    ["broken JSON", "{"],
    ["an unknown format version", '{ "formatVersion": 2 }'],
  ])("leaves a course.json with %s untouched", async (_, content) => {
    await run();
    await writeFile(contentFile("course.json"), content);

    expect(await run()).toBe(1);

    expect(claude.requests).toHaveLength(1);
    await expectSplitFailure(/course\.json illisible/);
    expect(await readFile(contentFile("course.json"), "utf8")).toBe(content);
  });

  it("leaves an unreadable status untouched, keeping its count", async () => {
    await run();
    await writeFile(contentFile("course.status.json"), "{");

    expect(await run()).toBe(1);

    expect(errors[0]).toMatch(/course\.status\.json illisible/);
    expect(await readFile(contentFile("course.status.json"), "utf8")).toBe("{");
  });
});

describe("identifiers", () => {
  it("derives chapter identifiers from titles", () => {
    expect(
      chapterIds(["Été", "été", "ÉTÉ", "???", `${"a".repeat(59)} b`]),
    ).toEqual(["ete", "ete-2", "ete-3", "chapitre", "a".repeat(59)]);
  });

  it("derives slide identifiers from fingerprints", () => {
    const fingerprint = "0123456789abcdef";

    expect(slideIds([fingerprint, fingerprint])).toEqual([
      "slide-0123456789ab",
      "slide-0123456789ab-2",
    ]);
  });
});
