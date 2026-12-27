import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { notesAnswerSchema, notesSchema } from "../../src/format/notes.ts";
import { supportStatusSchema } from "../../src/format/status.ts";
import {
  type AnswerElement,
  checkElement,
  notesFor,
} from "../../src/generation/checks/notes.ts";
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
import { buildPdf } from "../fixtures/pdf.ts";
import { buildPptx, fakeRenderer } from "../fixtures/pptx.ts";

let root: string;
let errors: string[];
let sent: string[];
let claude: ReturnType<typeof fakeClaude>;
let context: GenerateContext;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "revisio-notes-"));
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
    log: () => {},
    logError: (message) => errors.push(message),
  };
  await addFile(
    "Livre 1.pptx",
    buildPptx([
      { title: "Stocks", body: ["Un stock s’accumule"], notes: "Note orale" },
      { title: "Flux", body: ["Un flux le modifie"] },
      { title: "Boucles", body: ["Une boucle renforce"] },
      { title: "Délais", body: ["Un délai retarde"] },
    ]),
  );
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

async function addFile(file: string, content: Uint8Array | string) {
  const path = join(context.coursesDir, "Mon cours", file);
  await mkdir(join(path, ".."), { recursive: true });
  await writeFile(path, content);
}

const split: Answer = {
  value: {
    chapters: [
      { document: 1, firstSlide: 1, title: "Un" },
      { document: 1, firstSlide: 3, title: "Deux" },
    ],
  },
};

/** Splits into `un` (slides 1-2) and `deux` (3-4), then gives the answers. */
async function start(...answers: Answer[]) {
  claude = fakeClaude(split, ...answers);
  context = { ...context, claude };
  return run();
}

/** Runs again on the frozen split: every call writes notes. */
async function again(...answers: Answer[]) {
  claude = fakeClaude(...answers);
  context = { ...context, claude };
  return run("--force");
}

function run(...options: string[]) {
  errors.length = 0;
  sent.length = 0;
  return generate(["mon-cours", ...options], context);
}

const contentFile = (file: string) =>
  join(context.contentDir, "mon-cours", file);
const json = async (file: string) =>
  JSON.parse(await readFile(contentFile(file), "utf8"));
const readNotes = async (chapter: string) =>
  notesSchema.parse(await json(`${chapter}/notes.json`));
const readStatus = async (chapter: string) =>
  supportStatusSchema.parse(await json(`${chapter}/notes.status.json`));
const slideIds = async (): Promise<string[]> =>
  (await json("course.json")).documents[0].slides.map(
    (slide: { id: string }) => slide.id,
  );
const notesRequests = () =>
  claude.requests
    .filter((request) => request.step === "notes")
    .map((request) => ({ ...request, data: JSON.parse(request.input) }));

const paragraph = { kind: "paragraph", text: "Texte" };

const answer = (...elements: object[]): Answer => ({
  value: { sections: [{ title: "Section", elements }] },
});

const cited = (...sources: object[]) => ({
  nature: "course",
  block: paragraph,
  sources,
});

const onSlide = (slide: number, quote?: string, extra: object = {}) => ({
  location: "slide",
  slide,
  ...(quote !== undefined && { quote }),
  ...extra,
});

const sixBlocks = answer(
  cited(onSlide(1, "stock s'accumule")),
  {
    nature: "course",
    block: { kind: "list", items: ["a", "b"] },
    sources: [{ location: "slide-notes", slide: 1, quote: "Note orale" }],
  },
  {
    nature: "course",
    block: { kind: "table", headers: ["A", "B"], rows: [["1", "2"]] },
    sources: [onSlide(2, "Un flux")],
  },
  {
    nature: "complement",
    block: { kind: "formula", latex: "S_t = \\int_0^t F\\,dt" },
  },
  {
    nature: "correction",
    statement: "Un flux est un stock",
    reason: "Un flux modifie un stock.",
    block: { kind: "definition", term: "Flux", text: "Variation d'un stock" },
    sources: [onSlide(2, "Un flux le modifie")],
  },
  { nature: "complement", block: { kind: "pitfall", text: "Confusion" } },
);

/** One notification for the failed chapter `un`; `deux` is still written. */
async function expectFailure(reason: RegExp) {
  expect(sent).toEqual([
    "Revisio : échec pour « mon-cours ». Supports échoués : 1.",
  ]);
  expect(errors[0]).toMatch(reason);
  expect(notesRequests()).toHaveLength(2);
  expect((await readStatus("deux")).state).toBe("ready");
  const status = await readStatus("un");
  expect(status.state).toBe("failed");
  expect(status.reason).toMatch(reason);
  expect(await readdir(contentFile("un"))).toEqual(["notes.status.json"]);
}

describe("notes of a chapter (E01-REQ-13)", () => {
  it("writes sourced notes and a ready state for each chapter", async () => {
    expect(await start(sixBlocks)).toBe(0);

    const ids = await slideIds();
    const notes = await readNotes("un");
    const elements = notes.sections[0]?.elements ?? [];
    expect(elements.map((element) => element.id)).toEqual([
      "e1",
      "e2",
      "e3",
      "e4",
      "e5",
      "e6",
    ]);
    expect(elements[0]).toMatchObject({
      nature: "course",
      sources: [
        {
          document: "Livre 1.pptx",
          location: "slide",
          slide: ids[0],
          quote: "stock s'accumule",
        },
      ],
    });
    expect(elements[4]).toMatchObject({
      nature: "correction",
      statement: "Un flux est un stock",
      sources: [{ slide: ids[1] }],
    });
    expect(await readNotes("deux")).toMatchObject({ formatVersion: 1 });
    for (const chapter of ["un", "deux"]) {
      expect(await readStatus(chapter)).toMatchObject({
        state: "ready",
        removals: 0,
        calls: [
          { support: "notes", step: "notes" },
          { support: "notes", step: "review" },
        ],
      });
    }
    expect(errors).toEqual([]);
    expect(sent).toEqual([]);
  });

  it("lets Claude read the images of the chapter only", async () => {
    await start();

    const [first, second] = notesRequests();
    expect(first?.data.slides).toMatchObject([
      { position: 1, image: "slide-1.png", notes: "Note orale" },
      { position: 2, image: "slide-2.png" },
    ]);
    expect(first?.settings.maxTurns).toBe(testConfig.claude.maxTurns + 2);
    expect((await readdir(second?.cwd ?? "")).sort()).toEqual([
      "slide-3.png",
      "slide-4.png",
    ]);
    expect(await readFile(join(second?.cwd ?? "", "slide-3.png"), "utf8")).toBe(
      "image 3",
    );
  });

  it("leaves course.json identical byte for byte (INV-11)", async () => {
    await run("--split-only");
    const before = await readFile(contentFile("course.json"));

    expect(await again()).toBe(0);

    expect(await readFile(contentFile("course.json"))).toEqual(before);
  });

  it("stops after the split with --split-only", async () => {
    claude = fakeClaude(split);
    context = { ...context, claude };

    expect(await run("--split-only")).toBe(0);

    expect(notesRequests()).toEqual([]);
    expect((await readdir(contentFile(""))).sort()).toEqual([
      "course.json",
      "course.status.json",
      "runs.json",
    ]);
  });

  it("sends exactly the slides of each chapter, and none for a retired one", async () => {
    claude = fakeClaude(split);
    context = { ...context, claude };
    await run("--split-only");
    const course = await json("course.json");
    const [a, b, c, d] = await slideIds();
    course.chapters[0].slides = [a, c];
    course.chapters[1].slides = [b, d];
    course.chapters.push({
      id: "retire",
      title: "Retiré",
      document: "Livre 1.pptx",
      slides: [],
      lastSlides: [a],
    });
    await writeFile(contentFile("course.json"), JSON.stringify(course));

    expect(await again()).toBe(0);

    expect(
      notesRequests().map(({ data }) =>
        data.slides.map((slide: { position: number }) => slide.position),
      ),
    ).toEqual([
      [1, 3],
      [2, 4],
    ]);
    expect(await readdir(contentFile(""))).not.toContain("retire");
  });

  it.each<[string | undefined, string]>([
    ["en", "en"],
    [undefined, "fr"],
  ])(
    "asks for the language %s of revisio.json as %s",
    async (given, sentAs) => {
      await addFile("revisio.json", JSON.stringify({ language: given }));

      await start();

      expect(notesRequests().map(({ data }) => data.language)).toEqual([
        sentAs,
        sentAs,
      ]);
    },
  );
});

describe("notes of the student (E01-REQ-13)", () => {
  const filesSent = () =>
    notesRequests().map(({ data }) =>
      data.studentNotes.map((notes: { file: string }) => notes.file),
    );

  it("attaches each file of notes/ by its name and keeps its text", async () => {
    await addFile("notes/un.md", "\uFEFFPour le premier chapitre");
    await addFile("notes/general.txt", "Pour tout le cours");
    await addFile("notes/resume.pdf", buildPdf([{ lines: ["Page de notes"] }]));
    await addFile("notes/brouillon.docx", "ignored");

    await start(
      answer(
        cited({
          location: "student-notes",
          file: "un.md",
          quote: "premier chapitre",
        }),
      ),
    );

    expect(filesSent()).toEqual([
      ["general.txt", "resume.pdf", "un.md"],
      ["general.txt", "resume.pdf"],
    ]);
    expect(notesRequests()[0]?.data.studentNotes).toContainEqual({
      file: "resume.pdf",
      text: "Page de notes",
    });
    expect((await readNotes("un")).sections[0]?.elements[0]).toMatchObject({
      sources: [{ document: "notes/un.md", location: "student-notes" }],
    });
  });

  it("gives a file named after a document to the chapters of that document", () => {
    const course = {
      chapters: [{ id: "un" }, { id: "deux" }],
      documents: [{ file: "Livre 1.pptx" }, { file: "Livre 2.pptx" }],
    };
    const files = [{ file: "Livre 2.md", text: "Notes" }];

    expect(
      notesFor({ id: "un", document: "Livre 1.pptx" }, course, files),
    ).toEqual([]);
    expect(
      notesFor({ id: "deux", document: "Livre 2.pptx" }, course, files),
    ).toEqual(files);
  });

  it("logs and leaves out a PDF without text", async () => {
    const logs: string[] = [];
    context = { ...context, log: (message) => logs.push(message) };
    await addFile("notes/scan.pdf", buildPdf([{ rectangle: 100 }]));

    expect(await start()).toBe(0);

    expect(logs).toContain("Notes ignorées : « scan.pdf » n'a pas de texte.");
    expect(filesSent()).toEqual([[], []]);
  });

  it.each<[string, Buffer]>([
    ["UTF-16", Buffer.from("\uFEFFRésumé", "utf16le")],
    ["cp1252", Buffer.from("Résumé", "latin1")],
  ])("refuses notes in %s before any writing call", async (_, bytes) => {
    await addFile("notes/un.txt", bytes);

    expect(await start()).toBe(1);

    expect(errors[0]).toMatch(/notes\/un\.txt.*UTF-8/);
    expect(notesRequests()).toEqual([]);
  });

  it("fails before any writing call on an unreadable PDF of notes", async () => {
    await addFile("notes/abime.pdf", new Uint8Array([1, 2, 3]));

    expect(await start()).toBe(1);

    expect(errors[0]).toContain("notes/abime.pdf");
    expect(notesRequests()).toEqual([]);
    expect(sent).toHaveLength(1);
  });
});

describe("quotes and scope (E01-REQ-15)", () => {
  it("accepts another case, other spaces and a drawing", async () => {
    const code = await start(
      answer(
        cited(onSlide(1, "UN   STOCK\ns'accumule")),
        cited(onSlide(2, undefined, { visual: true })),
      ),
    );

    expect(code).toBe(0);
    expect((await readNotes("un")).sections[0]?.elements[1]).toMatchObject({
      sources: [{ visual: true }],
    });
  });

  it.each<[string, object, RegExp]>([
    ["an invented quote", onSlide(1, "inventée"), /e1 : citation absente/],
    [
      "a quote from another slide",
      onSlide(1, "Un flux"),
      /citation absente de la diapo 1/,
    ],
    [
      "a slide quote cited in its notes",
      { location: "slide-notes", slide: 1, quote: "Un stock" },
      /les notes de la diapo 1/,
    ],
    ["a quote too short", onSlide(1, "Un"), /moins de 3 caractères/],
    ["a missing quote", onSlide(1), /citation manquante/],
    [
      "a drawing in the presenter notes",
      { location: "slide-notes", slide: 1, visual: true },
      /« visual » hors d'une diapo/,
    ],
    [
      "a slide of another chapter",
      onSlide(3, "Une boucle"),
      /diapo 3 hors du chapitre/,
    ],
    [
      "notes that are not attached",
      { location: "student-notes", file: "deux.md", quote: "Ailleurs" },
      /notes non rattachées/,
    ],
  ])("refuses %s", async (_, source, reason) => {
    await addFile("notes/deux.md", "Ailleurs");

    expect(await start(answer(cited(source)))).toBe(1);

    await expectFailure(reason);
  });

  it("refuses a formula KaTeX rejects", async () => {
    const element = {
      nature: "complement",
      block: { kind: "formula", latex: "\\frac{1}{" },
    };

    expect(await start(answer(element))).toBe(1);

    await expectFailure(/formule refusée par KaTeX/);
  });

  it.each<[string, object]>([
    ["course content without source", { nature: "course", block: paragraph }],
    [
      "a complement with a source",
      { ...cited(onSlide(1, "Un stock")), nature: "complement" },
    ],
    [
      "a correction without reason",
      {
        ...cited(onSlide(1, "Un stock")),
        nature: "correction",
        statement: "Énoncé",
      },
    ],
  ])("refuses %s (E01-REQ-14)", async (_, element) => {
    expect(await start(answer(element))).toBe(1);

    await expectFailure(/ne suit pas le schéma/);
  });
});

describe("table of the wrong width", () => {
  it("is a defect of its element, not of the whole answer", () => {
    const { value } = answer({
      nature: "complement",
      block: { kind: "table", headers: ["A", "B"], rows: [["1"]] },
    }) as { value: unknown };
    const answered = notesAnswerSchema.parse(value);
    const [element] = answered.sections[0]?.elements ?? [];

    const checked = checkElement("e1", element as AnswerElement, {
      document: "Livre 1.pptx",
      slides: [],
      studentNotes: [],
    });

    expect(checked).toMatchObject({
      ok: false,
      defects: [expect.stringContaining("tableau")],
    });
  });
});

describe("failed attempt (E01-REQ-18, E01-REQ-25)", () => {
  const refused = answer(cited(onSlide(1, "inventée")));

  it.each<[string, Answer]>([
    ["an answer outside the schema", { value: { sections: [] } }],
    [
      "an error of Claude",
      { error: { code: "claude-failed", message: "quota" } },
    ],
    ["a timeout", { error: { code: "claude-timeout", message: "délai" } }],
  ])("keeps the previous notes on %s", async (_, failure) => {
    await start();
    const before = await readFile(contentFile("un/notes.json"));

    expect(await again(failure)).toBe(1);

    expect(await readFile(contentFile("un/notes.json"))).toEqual(before);
    expect(await readStatus("un")).toMatchObject({
      state: "failed",
      reason: expect.any(String),
    });
    expect(sent).toEqual([
      "Revisio : échec pour « mon-cours ». Supports échoués : 1.",
    ]);
    expect(notesRequests()).toHaveLength(2);
  });

  it("adds calls to a failed state and replaces those of a ready one", async () => {
    await start(refused);
    await again(refused);
    expect((await readStatus("un")).calls).toHaveLength(6);

    await again();
    expect(await readStatus("un")).toMatchObject({ state: "ready" });
    expect((await readStatus("un")).calls).toHaveLength(8);

    await again();
    expect((await readStatus("un")).calls).toHaveLength(2);
  });

  it.each(["ready", "failed"])(
    "writes a failed state when the preparation fails after a %s one",
    async (state) => {
      await start(...(state === "failed" ? [refused] : []));
      // Images announced but never written: the copy fails before the call
      context = {
        ...context,
        renderer: {
          render: async (_, outputDir) => ({
            ok: true,
            value: [1, 2, 3, 4].map((n) => join(outputDir, `${n}.png`)),
          }),
        },
      };

      expect(await again()).toBe(1);

      expect(notesRequests()).toEqual([]);
      const status = await readStatus("un");
      expect(status).toMatchObject({
        state: "failed",
        reason: expect.stringMatching(/Préparation de la fiche impossible/),
      });
      expect(status.calls).toHaveLength(state === "failed" ? 3 : 0);
      expect(sent).toHaveLength(1);
    },
  );

  it("calls nothing for a chapter whose state is unreadable, and keeps the file", async () => {
    await start();
    await writeFile(contentFile("un/notes.status.json"), "{");

    expect(await again()).toBe(1);

    expect(notesRequests().map(({ data }) => data.chapter.title)).toEqual([
      "Deux",
    ]);
    expect(errors[0]).toMatch(/notes\.status\.json illisible/);
    expect(await readFile(contentFile("un/notes.status.json"), "utf8")).toBe(
      "{",
    );
    expect(sent).toHaveLength(1);
  });
});
