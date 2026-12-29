import { describe, expect, it } from "vitest";
import { DESIGN } from "../../src/format/design.ts";
import { notesHash } from "../../src/format/diagrams.ts";
import { notesSchema } from "../../src/format/notes.ts";
import { loadChapter } from "../../src/ui/notes/chapter.ts";

function fetchFrom(files: Record<string, unknown>, requested: string[] = []) {
  return async (url: string) => {
    requested.push(url);
    const file = files[url.replace("/content/", "").replace("?optional", "")];
    if (file === undefined) return new Response("", { status: 404 });
    return new Response(typeof file === "string" ? file : JSON.stringify(file));
  };
}

const slide = (id: string, position: number) => ({
  id,
  position,
  fingerprint: "f",
});

const chapter = (id: string, slides: string[]) => ({
  id,
  title: `Titre ${id}`,
  document: "Cours.pptx",
  slides,
  lastSlides: slides.length ? [] : ["s1"],
});

const course = {
  formatVersion: 1,
  slug: "c",
  title: "Cours",
  language: "fr",
  documents: [
    {
      file: "Cours.pptx",
      slides: [slide("s1", 4)],
      removed: [{ ...slide("old", 3), chapter: "one" }],
    },
  ],
  chapters: [chapter("one", ["s1"]), chapter("retired", [])],
};

const source = (location: string, id?: string) => ({
  // The name of the file before it was renamed
  document: location === "student-notes" ? "notes/mes notes.md" : "Ancien.pptx",
  location,
  ...(id && { slide: id }),
  quote: "citation",
});

const paragraph = { kind: "paragraph", text: "Texte." };

const notes = (formatVersion = 1) => ({
  formatVersion,
  sections: [
    {
      title: "Section",
      elements: [
        {
          id: "e1",
          nature: "course",
          block: paragraph,
          sources: [
            source("slide", "s1"),
            source("slide", "s1"),
            source("slide-notes", "s1"),
            source("student-notes"),
            source("slide", "old"),
            source("slide-notes", "old"),
            source("slide", "nowhere"),
          ],
        },
        { id: "e2", nature: "complement", block: paragraph },
        {
          id: "e3",
          nature: "correction",
          statement: "Faux.",
          sources: [source("slide", "s1")],
          reason: "Parce que.",
          block: paragraph,
        },
      ],
    },
  ],
});

const status = (state: string, removals?: number) => ({
  formatVersion: 1,
  state,
  calls: [],
  ...(removals !== undefined && { removals }),
});

async function load(statusFile: unknown, notesFile: unknown) {
  const view = await loadChapter(
    fetchFrom({
      "c/course.json": course,
      "c/one/notes.status.json": statusFile,
      "c/one/notes.json": notesFile,
    }),
    "c",
    "one",
  );
  if (view === "unreadable") throw new Error("course.json was not read");
  return view;
}

describe("loadChapter", () => {
  it("labels each source with the position read in course.json", async () => {
    const view = await load(status("ready", 2), notes());

    expect(view).toMatchObject({
      courseTitle: "Cours",
      title: "Titre one",
      document: "Cours.pptx",
      state: "ready",
      sheet: { removals: 2 },
    });
    expect(view?.sheet?.sections[0]?.elements).toMatchObject([
      {
        nature: "course",
        sources: [
          "diapo 4",
          "notes de la diapo 4",
          "notes de l'étudiant (mes notes.md)",
          "diapo 3 (retirée du cours)",
          "notes de la diapo 3 (retirée du cours)",
          "diapo introuvable",
        ],
      },
      { nature: "complement" },
      {
        nature: "correction",
        statement: "Faux.",
        sources: ["diapo 4"],
        reason: "Parce que.",
      },
    ]);
  });

  it("counts no removal when the status gives none", async () => {
    const view = await load(status("ready"), notes());

    expect(view?.sheet?.removals).toBe(0);
  });

  it("keeps the sheet of a failed update, its removals unknown", async () => {
    const view = await load(status("failed", 5), notes());

    expect(view).toMatchObject({
      state: "update-failed",
      sheet: { removals: "unknown" },
    });
  });

  it.each([
    ["no status", undefined, notes(), "to-generate"],
    ["a failure without notes", status("failed"), undefined, "failed"],
    ["an unknown version", status("ready"), notes(999), "to-regenerate"],
    ["an invalid file", status("ready"), "{", "to-regenerate"],
    ["an invalid status", "{", notes(), "to-regenerate"],
  ])("gives no sheet with %s", async (_, statusFile, notesFile, state) => {
    const view = await load(statusFile, notesFile);

    expect(view).toEqual({
      courseTitle: "Cours",
      title: "Titre one",
      document: "Cours.pptx",
      state,
      diagramsState: "to-generate",
      quizState: "to-generate",
      cardsState: "to-generate",
      rank: 0,
    });
  });

  const two = {
    ...course,
    documents: [
      { ...course.documents[0], slides: [slide("s1", 4), slide("s2", 5)] },
    ],
    // Written out of order: the slides give the ranks
    chapters: [chapter("two", ["s2"]), chapter("one", ["s1"])],
  };
  const sheet = (id: string, state = "ready", file: unknown = notes()) => ({
    [`c/${id}/notes.status.json`]: status(state),
    [`c/${id}/notes.json`]: file,
  });

  it.each(["ready", "failed"])(
    "gives the next chapter when it has a sheet (%s)",
    async (state) => {
      const requested: string[] = [];
      const files = {
        "c/course.json": two,
        ...sheet("one"),
        ...sheet("two", state),
      };

      const view = await loadChapter(fetchFrom(files, requested), "c", "one");

      expect(view).toMatchObject({
        rank: 0,
        next: { id: "two", title: "Titre two", rank: 1 },
      });
      expect(requested.filter((url) => url.includes("/two/"))).toEqual([
        "/content/c/two/notes.status.json?optional",
        "/content/c/two/notes.json?optional",
      ]);
    },
  );

  it.each([
    ["is not generated", {}],
    ["failed", { "c/two/notes.status.json": status("failed") }],
    ["is of an unknown version", sheet("two", "ready", notes(999))],
  ])("gives no next chapter when its sheet %s", async (_, files) => {
    const fetch = fetchFrom({
      "c/course.json": two,
      ...sheet("one"),
      ...files,
    });

    const view = await loadChapter(fetch, "c", "one");

    expect(view).toHaveProperty("sheet");
    expect(view).not.toHaveProperty("next");
  });

  it("reads an empty answer as an absent file", async () => {
    const files = fetchFrom({ "c/course.json": two, ...sheet("one") });
    const fetch = async (url: string) =>
      url.includes("/two/") ? new Response(null, { status: 204 }) : files(url);

    const view = await loadChapter(fetch, "c", "one");

    expect(view).not.toHaveProperty("next");
  });

  it("shows the sheet when the next chapter cannot be read", async () => {
    const files = fetchFrom({ "c/course.json": two, ...sheet("one") });
    const fetch = async (url: string) =>
      url.includes("/two/") ? Promise.reject(new TypeError()) : files(url);

    const view = await loadChapter(fetch, "c", "one");

    expect(view).toHaveProperty("sheet");
    expect(view).not.toHaveProperty("next");
  });

  it.each([
    ["an unknown chapter", "c", "two"],
    ["a retired chapter", "c", "retired"],
    ["an unknown course", "d", "one"],
  ])("finds nothing for %s", async (_, slug, chapterId) => {
    const fetch = fetchFrom({ "c/course.json": course });

    expect(await loadChapter(fetch, slug, chapterId)).toBeUndefined();
  });

  it.each([
    ["invalid", "{"],
    ["of an unknown version", { ...course, formatVersion: 999 }],
  ])("cannot tell with a course.json that is %s", async (_, file) => {
    const fetch = fetchFrom({ "c/course.json": file });

    expect(await loadChapter(fetch, "c", "one")).toBe("unreadable");
  });

  it("requests no file for a slug that is not one", async () => {
    const requested: string[] = [];

    expect(
      await loadChapter(fetchFrom({}, requested), "..", "one"),
    ).toBeUndefined();
    expect(requested).toEqual([]);
  });

  it("fails when the server cannot be reached", async () => {
    await expect(
      loadChapter(async () => Promise.reject(new TypeError()), "c", "one"),
    ).rejects.toThrow();
  });
});

describe("loadChapter, diagrams", () => {
  const cited = (
    id: string,
    at: string,
    nature: "course" | "correction" = "course",
  ) => ({
    id,
    nature,
    block: paragraph,
    sources: [source("slide", at)],
    ...(nature === "correction" && { statement: "Faux.", reason: "Car." }),
  });
  const sheet = {
    formatVersion: 1,
    sections: [
      { title: "A", elements: [cited("e1", "s1"), cited("e2", "s2")] },
      {
        title: "B",
        elements: [
          cited("e3", "s2", "correction"),
          { id: "c1", nature: "complement", block: paragraph },
        ],
      },
    ],
  };
  const two = {
    ...course,
    documents: [
      { ...course.documents[0], slides: [slide("s1", 4), slide("s2", 5)] },
    ],
    chapters: [chapter("one", ["s1"]), chapter("two", ["s2"])],
  };
  const svg = '<svg viewBox="0 0 760 100"><rect class="accent"/></svg>';
  const diagram = (id: string, elements: string[], body = svg) => ({
    id,
    title: `Titre ${id}`,
    idea: "Idée",
    alt: `Texte ${id}`,
    elements,
    svg: body,
  });

  async function shown(
    diagrams: unknown[],
    { id = "one", state = "ready", formatVersion = 1, hash = "" } = {},
  ) {
    const files = {
      "c/course.json": two,
      [`c/${id}/notes.status.json`]: status("ready"),
      [`c/${id}/notes.json`]: sheet,
      [`c/${id}/diagrams.status.json`]: status(state),
      ...(diagrams.length && {
        [`c/${id}/diagrams.json`]: {
          formatVersion,
          notes: hash || (await notesHash(notesSchema.parse(sheet))),
          diagrams,
        },
      }),
    };
    const view = await loadChapter(fetchFrom(files), "c", id);
    if (!view || view === "unreadable") throw new Error("no chapter");
    const elements = view.sheet?.sections.flatMap((s) => s.elements) ?? [];
    return {
      state: view.diagramsState,
      elements,
      placed: elements.flatMap((element) =>
        (element.diagrams ?? []).map((d) => [element.id, d.id]),
      ),
    };
  }

  it("places each diagram after the last element it cites, once", async () => {
    const { placed, state } = await shown([
      diagram("d1", ["e3", "e1"]),
      diagram("d2", ["e2"]),
      diagram("d3", ["e3"]),
    ]);

    expect(state).toBe("ready");
    expect(placed).toEqual([
      ["e2", "d2"],
      ["e3", "d1"],
      ["e3", "d3"],
    ]);
  });

  it("gives the title, the source labels once and the correction", async () => {
    const { elements } = await shown([
      diagram("d1", ["e1", "e2"]),
      diagram("d2", ["e2", "e3"]),
    ]);

    expect(elements[1]?.diagrams).toMatchObject([
      {
        title: "Titre d1",
        alt: "Texte d1",
        sources: ["diapo 4", "diapo 5"],
        correction: false,
      },
    ]);
    expect(elements[2]?.diagrams).toMatchObject([
      { sources: ["diapo 5"], correction: true },
    ]);
  });

  it.each([
    ["one", DESIGN.colors["chapter-1"], DESIGN.colors["chapter-1-dark"]],
    ["two", DESIGN.colors["chapter-2"], DESIGN.colors["chapter-2-dark"]],
  ])("draws chapter %s in its colour, light and dark", async (id, a, b) => {
    const { elements } = await shown([diagram("d1", ["e1"])], { id });
    const [drawn] = elements[0]?.diagrams ?? [];
    const prefix = "data:image/svg+xml;charset=utf-8,";

    expect(drawn?.light.startsWith(prefix)).toBe(true);
    expect(drawn?.light).not.toMatch(/[ ,]svg/);
    expect(decodeURIComponent(drawn?.light ?? "")).toContain(`fill:${a}`);
    expect(decodeURIComponent(drawn?.dark ?? "")).toContain(`fill:${b}`);
  });

  it.each([
    ["an unknown element", diagram("bad", ["e1", "e9"])],
    ["a complement", diagram("bad", ["e1", "c1"])],
    ["no viewBox", diagram("bad", ["e1"], "<svg></svg>")],
  ])("leaves out a diagram with %s, the others shown", async (_, bad) => {
    const { placed } = await shown([bad, diagram("d1", ["e1"])]);

    expect(placed).toEqual([["e1", "d1"]]);
  });

  it.each([
    ["stale", { hash: "old" }, "to-generate"],
    ["of an unknown version", { formatVersion: 999 }, "to-regenerate"],
  ])("shows none of a file that is %s", async (_, options, expected) => {
    const { placed, state, elements } = await shown(
      [diagram("d1", ["e1"])],
      options,
    );

    expect({ placed, state }).toEqual({ placed: [], state: expected });
    expect(elements).toHaveLength(4);
  });

  it("states a failure without file", async () => {
    const { placed, state } = await shown([], { state: "failed" });

    expect({ placed, state }).toEqual({ placed: [], state: "failed" });
  });

  it("keeps the diagrams of a failed update of the current sheet", async () => {
    const { placed, state } = await shown([diagram("d1", ["e1"])], {
      state: "failed",
    });

    expect({ placed, state }).toEqual({
      placed: [["e1", "d1"]],
      state: "update-failed",
    });
  });

  it("shows the sheet when a diagram file cannot be fetched", async () => {
    const files = fetchFrom({
      "c/course.json": two,
      "c/one/notes.status.json": status("ready"),
      "c/one/notes.json": sheet,
    });
    const fetch = async (url: string) =>
      url.includes("/diagrams") ? Promise.reject(new TypeError()) : files(url);

    const view = await loadChapter(fetch, "c", "one");

    expect(view).toHaveProperty("sheet");
    expect(view).not.toHaveProperty("diagramsState");
  });
});

describe("loadChapter, quiz", () => {
  const sourced = (
    id: string,
    at: string,
    nature: "course" | "correction" = "course",
  ) => ({
    id,
    nature,
    block: paragraph,
    sources: [source("slide", at)],
    ...(nature === "correction" && { statement: "Faux.", reason: "Car." }),
  });
  const sheet = {
    formatVersion: 1,
    sections: [
      {
        title: "A",
        elements: [sourced("e1", "s1"), sourced("e2", "s1")],
      },
      {
        title: "B",
        elements: [
          sourced("e3", "old", "correction"),
          { id: "c1", nature: "complement", block: paragraph },
        ],
      },
    ],
  };
  const question = (elements: string[]) => ({
    id: "q1",
    statement: "Question ?",
    choices: ["Un", "Deux", "Trois", "Quatre"],
    answer: 2,
    explanation: "Parce que.",
    elements,
  });

  async function quizOf({
    elements = [["e1"]],
    state = "ready",
    formatVersion = 1,
    hash = "",
    notesState = "ready",
  } = {}) {
    const view = await loadChapter(
      fetchFrom({
        "c/course.json": course,
        "c/one/notes.status.json": status(notesState),
        ...(notesState === "ready" && { "c/one/notes.json": sheet }),
        "c/one/quiz.status.json": status(state),
        "c/one/quiz.json": {
          formatVersion,
          notes: hash || (await notesHash(notesSchema.parse(sheet))),
          questions: elements.map(question),
        },
      }),
      "c",
      "one",
    );
    if (!view || view === "unreadable") throw new Error("no chapter");
    return view;
  }

  it("gives each question the sources of the cited elements once", async () => {
    const { quiz, quizState } = await quizOf({
      elements: [
        ["e1", "e2"],
        ["e1", "e3", "c1", "e9"],
        ["c1", "e9"],
      ],
    });

    expect(quizState).toBe("ready");
    expect(
      quiz?.questions.map(({ sources, correction }) => [sources, correction]),
    ).toEqual([
      [["diapo 4"], false],
      [["diapo 4", "diapo 3 (retirée du cours)"], true],
      [[], false],
    ]);
    expect(quiz?.questions[0]).toMatchObject({
      statement: "Question ?",
      answer: 2,
      explanation: "Parce que.",
    });
  });

  it("tells a changed quiz by its hash", async () => {
    const [first, again, changed] = await Promise.all([
      quizOf(),
      quizOf(),
      quizOf({ elements: [["e2"]] }),
    ]);

    expect(again.quiz?.hash).toBe(first.quiz?.hash);
    expect(changed.quiz?.hash).not.toBe(first.quiz?.hash);
  });

  it("keeps the quiz of a failed update of the current sheet", async () => {
    const { quiz, quizState } = await quizOf({ state: "failed" });

    expect(quizState).toBe("update-failed");
    expect(quiz?.questions).toHaveLength(1);
  });

  it.each([
    ["of another sheet", { hash: "old" }, "to-generate"],
    ["without readable sheet", { notesState: "failed" }, "to-generate"],
    ["of an unknown version", { formatVersion: 999 }, "to-regenerate"],
  ])("gives no question of a quiz %s", async (_, options, expected) => {
    const view = await quizOf(options);

    expect(view.quizState).toBe(expected);
    expect(view).not.toHaveProperty("quiz");
  });

  it("shows the sheet when the quiz cannot be fetched", async () => {
    const files = fetchFrom({
      "c/course.json": course,
      "c/one/notes.status.json": status("ready"),
      "c/one/notes.json": sheet,
    });
    const fetch = async (url: string) =>
      url.includes("/quiz") ? Promise.reject(new TypeError()) : files(url);

    const view = await loadChapter(fetch, "c", "one");

    expect(view).toHaveProperty("sheet");
    expect(view).not.toHaveProperty("quizState");
  });
});

describe("loadChapter, cards", () => {
  const sheet = notes();
  const complements = {
    formatVersion: 1,
    sections: [
      {
        title: "A",
        elements: [{ id: "c1", nature: "complement", block: paragraph }],
      },
    ],
  };
  const card = (elements: string[]) => ({
    id: "c1",
    front: "Recto",
    back: "Verso",
    elements,
  });

  async function cardsOf({
    elements = [["e1"]],
    state = "ready",
    formatVersion = 1,
    hash = "",
    file = sheet as unknown,
  } = {}) {
    const view = await loadChapter(
      fetchFrom({
        "c/course.json": course,
        "c/one/notes.status.json": status("ready"),
        "c/one/notes.json": file,
        "c/one/cards.status.json": status(state),
        "c/one/cards.json": {
          formatVersion,
          notes: hash || (await notesHash(notesSchema.parse(file))),
          cards: elements.map(card),
        },
      }),
      "c",
      "one",
    );
    if (!view || view === "unreadable") throw new Error("no chapter");
    return view;
  }

  it("gives each card the sources of the cited elements once", async () => {
    const { cards, cardsState } = await cardsOf({
      elements: [["e1"], ["e3", "e3", "e2", "e9"], ["e2", "e9"]],
    });

    expect(cardsState).toBe("ready");
    expect(cards?.cards[0]).toMatchObject({ front: "Recto", back: "Verso" });
    expect(
      cards?.cards.slice(1).map(({ sources, correction }) => ({
        sources,
        correction,
      })),
    ).toEqual([
      { sources: ["diapo 4"], correction: true },
      { sources: [], correction: false },
    ]);
  });

  it("tells changed cards by their hash", async () => {
    const [first, again, changed] = await Promise.all([
      cardsOf(),
      cardsOf(),
      cardsOf({ elements: [["e2"]] }),
    ]);

    expect(again.cards?.hash).toBe(first.cards?.hash);
    expect(changed.cards?.hash).not.toBe(first.cards?.hash);
  });

  it.each([
    ["of another sheet", { hash: "old" }, "to-generate"],
    ["of an unknown version", { formatVersion: 999 }, "to-regenerate"],
  ])("gives no card of cards %s", async (_, options, expected) => {
    const view = await cardsOf(options);

    expect(view.cardsState).toBe(expected);
    expect(view).not.toHaveProperty("cards");
  });

  it("tells nothing of quiz nor cards for complements only", async () => {
    const view = await cardsOf({ file: complements });

    expect(view).toHaveProperty("sheet");
    expect(view).not.toHaveProperty("cardsState");
    expect(view).not.toHaveProperty("cards");
    expect(view).not.toHaveProperty("quizState");
  });
});
