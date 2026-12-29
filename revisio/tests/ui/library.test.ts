import { describe, expect, it } from "vitest";
import { notesHash } from "../../src/format/diagrams.ts";
import { notesSchema } from "../../src/format/notes.ts";
import { loadLibrary } from "../../src/ui/library.ts";

// Serves the given files of `content/`; a string is sent as it is
function fetchFrom(files: Record<string, unknown>) {
  const courses = [
    ...new Set(Object.keys(files).map((path) => path.split("/")[0])),
  ];
  const all: Record<string, unknown> = { "index.json": { courses }, ...files };
  return async (url: string) => {
    const file = all[url.replace("/content/", "").replace("?optional", "")];
    if (file === undefined) return new Response("", { status: 404 });
    return new Response(typeof file === "string" ? file : JSON.stringify(file));
  };
}

const slides = (prefix: string) =>
  [1, 2].map((position) => ({
    id: `${prefix}${position}`,
    position,
    fingerprint: "f",
  }));

const chapter = (id: string, document: string, ids: string[]) => ({
  id,
  title: `Titre ${id}`,
  document,
  slides: ids,
  lastSlides: ids.length ? [] : ["a1"],
});

const course = (title: string, chapters = [chapter("one", "A", ["a1"])]) => ({
  formatVersion: 1,
  slug: "course",
  title,
  language: "fr",
  documents: [
    { file: "A", slides: slides("a") },
    { file: "B", slides: slides("b") },
  ],
  chapters,
});

const status = (state: string, formatVersion = 1) => ({
  formatVersion,
  state,
  calls: [],
});

const split = (state: string) => ({ ...status(state), pendingDocuments: [] });

const notes = (formatVersion = 1) => ({
  formatVersion,
  sections: [
    {
      title: "S",
      elements: [
        {
          id: "e1",
          nature: "complement",
          block: { kind: "paragraph", text: "T" },
        },
      ],
    },
  ],
});

const diagrams = (hash: string, formatVersion = 1) => ({
  formatVersion,
  notes: hash,
  diagrams: [
    {
      id: "d1",
      title: "T",
      idea: "I",
      alt: "A",
      elements: ["e1"],
      svg: '<svg viewBox="0 0 760 100"></svg>',
    },
  ],
});

async function supportsOf(files: Record<string, unknown>) {
  const [loaded] = await loadLibrary(
    fetchFrom({ "c/course.json": course("C"), ...files }),
  );
  return loaded?.chapters[0]?.supports;
}

const current = await notesHash(notesSchema.parse(notes()));

describe("library", () => {
  it("lists each course with its own chapters only", async () => {
    const library = await loadLibrary(
      fetchFrom({
        "b/course.json": course("Zoologie", [chapter("cells", "A", ["a1"])]),
        "a/course.json": course("Algèbre", [chapter("sets", "A", ["a1"])]),
      }),
    );

    expect(
      library.map(({ title, chapters }) => [title, chapters.map((c) => c.id)]),
    ).toEqual([
      ["Algèbre", ["sets"]],
      ["Zoologie", ["cells"]],
    ]);
  });

  it("gives no course when there is none", async () => {
    expect(await loadLibrary(fetchFrom({}))).toEqual([]);
  });

  it("fails when the server gives no course list", async () => {
    await expect(
      loadLibrary(async () => new Response("", { status: 500 })),
    ).rejects.toThrow();
  });

  it("orders chapters by document then first slide, without retired ones", async () => {
    const chapters = [
      chapter("b-first", "B", ["b1"]),
      chapter("a-second", "A", ["a2"]),
      chapter("retired", "A", []),
      chapter("a-first", "A", ["a1"]),
    ];

    const [loaded] = await loadLibrary(
      fetchFrom({ "c/course.json": course("C", chapters) }),
    );

    expect(loaded?.chapters.map((item) => item.id)).toEqual([
      "a-first",
      "a-second",
      "b-first",
    ]);
  });

  it.each([
    ["no status", undefined, undefined, "to-generate"],
    ["ready", status("ready"), notes(), "ready"],
    ["ready without notes", status("ready"), undefined, "to-generate"],
    ["failed", status("failed"), undefined, "failed"],
    ["failed with notes", status("failed"), notes(), "update-failed"],
    ["unknown notes version", status("ready"), notes(999), "to-regenerate"],
    ["unknown status version", status("ready", 999), notes(), "to-regenerate"],
    ["invalid JSON", status("ready"), "{", "to-regenerate"],
    ["invalid schema", { state: "ready" }, notes(), "to-regenerate"],
  ])("states a chapter with %s", async (_, statusFile, notesFile, state) => {
    expect(
      await supportsOf({
        "c/one/notes.status.json": statusFile,
        "c/one/notes.json": notesFile,
      }),
    ).toEqual([
      { support: "notes", state },
      { support: "diagrams", state: "to-generate" },
      { support: "quiz", state: "to-generate" },
    ]);
  });

  const ready = status("ready");
  const failed = status("failed");

  it.each([
    ["no file", undefined, undefined, "to-generate"],
    ["a current file", ready, diagrams(current), "ready"],
    ["a stale file", ready, diagrams("old"), "to-generate"],
    ["a failure and a stale file", failed, diagrams("old"), "to-generate"],
    ["a failure without file", failed, undefined, "failed"],
    ["a failed update", failed, diagrams(current), "update-failed"],
    ["an unknown version", ready, diagrams(current, 999), "to-regenerate"],
    ["an invalid file", ready, "{", "to-regenerate"],
  ])("states the diagrams with %s", async (_, statusFile, file, state) => {
    const supports = await supportsOf({
      "c/one/notes.status.json": ready,
      "c/one/notes.json": notes(),
      "c/one/diagrams.status.json": statusFile,
      "c/one/diagrams.json": file,
    });

    expect(supports?.[1]).toEqual({ support: "diagrams", state });
  });

  const quiz = (hash: string, formatVersion = 1) => ({
    formatVersion,
    notes: hash,
    questions: [
      {
        id: "q1",
        statement: "Q",
        choices: ["a", "b", "c", "d"],
        answer: 0,
        explanation: "E",
        elements: ["e1"],
      },
    ],
  });

  it.each([
    ["no file", undefined, undefined, "to-generate"],
    ["a current file", ready, quiz(current), "ready"],
    ["a stale file", ready, quiz("old"), "to-generate"],
    ["a failure without file", failed, undefined, "failed"],
    ["a failed update", failed, quiz(current), "update-failed"],
    ["an unknown version", ready, quiz(current, 999), "to-regenerate"],
  ])("states the quiz with %s", async (_, statusFile, file, state) => {
    const supports = await supportsOf({
      "c/one/notes.status.json": ready,
      "c/one/notes.json": notes(),
      "c/one/quiz.status.json": statusFile,
      "c/one/quiz.json": file,
    });

    expect(supports?.[2]).toEqual({ support: "quiz", state });
  });

  it("states diagrams without a readable sheet as to generate", async () => {
    const supports = await supportsOf({
      "c/one/diagrams.status.json": ready,
      "c/one/diagrams.json": diagrams(current),
    });

    expect(supports?.[1]?.state).toBe("to-generate");
  });

  it("keeps the list when a diagram file cannot be fetched", async () => {
    const files = fetchFrom({
      "c/course.json": course("C"),
      "c/one/notes.status.json": ready,
      "c/one/notes.json": notes(),
    });

    const [loaded] = await loadLibrary(async (url) =>
      url.includes("/diagrams") ? Promise.reject(new TypeError()) : files(url),
    );

    expect(loaded?.chapters[0]?.supports).toEqual([
      { support: "notes", state: "ready" },
      { support: "quiz", state: "to-generate" },
    ]);
  });

  it("reads a file that starts with a byte order mark", async () => {
    expect(
      await supportsOf({
        "c/one/notes.status.json": `\uFEFF${JSON.stringify(status("ready"))}`,
        "c/one/notes.json": notes(),
      }),
    ).toContainEqual({ support: "notes", state: "ready" });
  });

  it("marks a failed split, with or without course.json", async () => {
    const library = await loadLibrary(
      fetchFrom({
        "split/course.json": course("Découpé"),
        "split/course.status.json": split("failed"),
        "never/course.status.json": split("failed"),
      }),
    );

    expect(
      library.map((c) => [c.title, c.splitFailed, c.chapters.length]),
    ).toEqual([
      ["Découpé", true, 1],
      ["never", true, 0],
    ]);
  });

  it("asks to regenerate an unreadable course and displays the others", async () => {
    const library = await loadLibrary(
      fetchFrom({
        "old/course.json": { ...course("Ancien"), formatVersion: 999 },
        "new/course.json": course("Nouveau"),
        "new/course.status.json": { ...split("ready"), formatVersion: 999 },
      }),
    );

    expect(
      library.map((c) => [c.title, c.toRegenerate, c.chapters.length]),
    ).toEqual([
      ["Nouveau", true, 1],
      ["old", true, 0],
    ]);
  });
});
