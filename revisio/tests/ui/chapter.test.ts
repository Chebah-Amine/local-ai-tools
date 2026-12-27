import { describe, expect, it } from "vitest";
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
