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
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { diagramsSchema, notesHash } from "../../src/format/diagrams.ts";
import { notesSchema } from "../../src/format/notes.ts";
import { supportStatusSchema } from "../../src/format/status.ts";
import {
  type GenerateContext,
  generate,
} from "../../src/generation/generate.ts";
import type {
  ClaudeError,
  DiagramRenderResult,
} from "../../src/generation/ports.ts";
import { writeJson } from "../../src/generation/steps/files.ts";
import { tokens } from "../../src/generation/steps/score.ts";
import {
  type Answer,
  fakeClaude,
  fakeCodeVersion,
  testConfig,
  verdict,
} from "../fixtures/claude.ts";
import {
  cleanRender,
  fakeDiagramRenderer,
} from "../fixtures/diagram-renderer.ts";
import { buildPptx, fakeRenderer } from "../fixtures/pptx.ts";

// Passes through, so that one test can make a single write fail
vi.mock("../../src/generation/steps/files.ts", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../src/generation/steps/files.ts")
    >();
  return { ...actual, writeJson: vi.fn(actual.writeJson) };
});

let root: string;
let errors: string[];
let logs: string[];
let sent: string[];
let claude: ReturnType<typeof fakeClaude>;
let context: GenerateContext;

const slides = [1, 2, 3, 4, 5].map((n) => ({
  title: `Diapo ${n}`,
  body: [`Texte ${n}`],
}));

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "revisio-diagrams-"));
  errors = [];
  logs = [];
  sent = [];
  context = {
    coursesDir: join(root, "cours"),
    workDir: join(root, "work"),
    contentDir: join(root, "content"),
    claude: fakeClaude(),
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
  await addDeck(slides);
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

async function addDeck(deck: typeof slides) {
  const folder = join(context.coursesDir, "Mon cours");
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, "Livre 1.pptx"), buildPptx(deck));
}

/** Runs with a new fake, which gets the answers in call order. */
function runWith(answers: Answer[], ...options: string[]) {
  claude = fakeClaude(...answers);
  context = { ...context, claude };
  errors.length = 0;
  logs.length = 0;
  sent.length = 0;
  return generate(["mon-cours", ...options], context);
}

const split = (...titles: string[]): Answer => ({
  value: {
    chapters: titles.map((title, index) => ({
      document: 1,
      firstSlide: index === 0 ? 1 : 5,
      title,
    })),
  },
});

/** Notes citing slides 2 and 4, with one complement. */
const sheet = (text = "Un stock"): Answer => ({
  value: {
    sections: [
      {
        title: "Section",
        elements: [
          {
            nature: "course",
            block: { kind: "paragraph", text },
            sources: [
              { location: "slide", slide: 2, quote: "Texte 2" },
              { location: "slide", slide: 4, quote: "Texte 4" },
            ],
          },
          {
            nature: "complement",
            block: { kind: "paragraph", text: "Explication" },
          },
        ],
      },
    ],
  },
});
const complement: Answer = {
  value: {
    sections: [
      {
        title: "Section",
        elements: [
          {
            nature: "complement",
            block: { kind: "paragraph", text: "Explication" },
          },
        ],
      },
    ],
  },
};
const clean: Answer = { value: { defects: [] } };

const diagram = (change: object = {}) => ({
  title: "Titre",
  idea: "Idée",
  alt: "Alternative",
  elements: ["e1"],
  svg: '<svg viewBox="0 0 760 100"><rect class="box" width="9" height="9"/></svg>',
  ...change,
});
const drawn = (...diagrams: object[]): Answer => ({ value: { diagrams } });

/** One chapter, `un`, with its notes and no diagram. */
const withNotes = () =>
  runWith([split("Un"), sheet(), clean], "--support", "notes");
const draw = (answers: Answer[] = [], ...options: string[]) =>
  runWith(answers, "--support", "diagrams", ...options);
const drawAndReview = ["diagrams", "diagrams-review"];
/** What a full run adds after the diagrams of a chapter. */
const quizAndReview = ["quiz", "quiz-review"];
const cardsAndReview = ["cards", "cards-review"];

const contentFile = (file: string) =>
  join(context.contentDir, "mon-cours", file);
const json = async (file: string) =>
  JSON.parse(await readFile(contentFile(file), "utf8"));
const readDiagrams = async (chapter = "un") =>
  diagramsSchema.parse(await json(`${chapter}/diagrams.json`));
const readStatus = async (chapter = "un") =>
  supportStatusSchema.parse(await json(`${chapter}/diagrams.status.json`));
const steps = () => claude.requests.map((request) => request.step);
const chapterFiles = async (chapter = "un") =>
  (await readdir(contentFile(chapter))).sort();

describe("diagrams of a chapter", () => {
  it("draws after the notes in a full run (E02-REQ-01)", async () => {
    expect(await runWith([split("Un", "Deux"), sheet(), clean])).toBe(0);

    // The second chapter cites nothing: its notes are complements
    expect(steps()).toEqual([
      "chapters",
      "notes",
      "review",
      "notes",
      "review",
      "diagrams",
      "diagrams-review",
      ...quizAndReview,
      ...cardsAndReview,
    ]);
    expect(logs).toContain(
      "Schémas : 1 chapitre(s) écrit(s), 0 déjà à jour, 0 en échec.",
    );
  });

  it("calls no sheet when the notes are up to date (E02-REQ-01, 03)", async () => {
    await withNotes();
    const before = await readFile(contentFile("un/notes.json"));

    expect(await runWith([])).toBe(0);

    expect(steps()).toEqual([
      ...drawAndReview,
      ...quizAndReview,
      ...cardsAndReview,
    ]);
    expect(await readFile(contentFile("un/notes.json"))).toEqual(before);
  });

  it("writes the diagrams and their state without a sheet call", async () => {
    await withNotes();
    const before = await readFile(contentFile("un/notes.json"));

    expect(await draw([drawn(diagram(), diagram({ title: "Deux" }))])).toBe(0);

    expect(steps()).toEqual(drawAndReview);
    const written = await readDiagrams();
    expect(written.diagrams.map(({ id }) => id)).toEqual(["d1", "d2"]);
    expect(written.diagrams[0]).toEqual({ id: "d1", ...diagram() });
    expect(written.notes).toBe(
      await notesHash(notesSchema.parse(await json("un/notes.json"))),
    );
    expect(await readStatus()).toMatchObject({
      state: "ready",
      fingerprint: expect.any(String),
      calls: [
        { support: "diagrams", step: "diagrams" },
        { support: "diagrams", step: "diagrams-review" },
      ],
    });
    expect(await readFile(contentFile("un/notes.json"))).toEqual(before);
  });

  it("draws nothing with --support notes (E02-REQ-02)", async () => {
    expect(await withNotes()).toBe(0);

    expect(steps()).not.toContain("diagrams");
    expect(await chapterFiles()).toEqual(["notes.json", "notes.status.json"]);
  });

  it("gives Claude the cited slides only (E02-REQ-04)", async () => {
    await withNotes();

    await draw();

    const [request] = claude.requests;
    expect((await readdir(request?.cwd ?? "")).sort()).toEqual([
      "d1.png",
      "slide-2.png",
      "slide-4.png",
    ]);
    const material = JSON.parse(request?.input ?? "");
    expect(material).toMatchObject({
      language: "fr",
      maxDiagrams: 3,
      slides: [
        { position: 2, image: "slide-2.png" },
        { position: 4, image: "slide-4.png" },
      ],
    });
    expect(material.notes[0].elements[0].sources).toMatchObject([
      { location: "slide", slide: 2 },
      { location: "slide", slide: 4 },
    ]);
    expect(request?.settings).toMatchObject({
      model: "opus",
      effort: "medium",
      maxTurns: testConfig.claude.maxTurns + 2,
    });
  });

  it("leaves out a cited slide that left the course", async () => {
    await withNotes();
    const notes = await json("un/notes.json");
    notes.sections[0].elements[0].sources[1].slide = "partie";
    await writeFile(contentFile("un/notes.json"), JSON.stringify(notes));

    expect(await draw()).toBe(0);

    expect(await readdir(claude.requests[0]?.cwd ?? "")).toEqual([
      "d1.png",
      "slide-2.png",
    ]);
  });

  it("skips and names a chapter without a ready sheet (E02-REQ-02)", async () => {
    const refused: Answer = { error: { code: "claude-failed", message: "x" } };
    await runWith(
      [split("Un", "Deux"), sheet(), clean, refused],
      "--support",
      "notes",
    );

    expect(await draw()).toBe(0);

    expect(steps()).toEqual(drawAndReview);
    expect(logs).toContain("Schémas ignorés : [deux], pas de fiche prête.");
    expect(await chapterFiles("deux")).toEqual(["notes.status.json"]);
    expect(sent).toEqual([]);
  });

  it("calls nothing for a sheet of complements only (INV-1)", async () => {
    await runWith([split("Un"), complement], "--support", "notes");

    expect(await draw()).toBe(0);

    expect(claude.requests).toEqual([]);
    expect(logs).toContain(
      "Schémas ignorés : [un], la fiche ne contient que des Compléments.",
    );
  });

  it("redraws only what changed, or with --force (E02-REQ-14)", async () => {
    await withNotes();
    await draw();

    expect(await draw()).toBe(0);
    expect(claude.requests).toEqual([]);
    expect(logs).toContain("Schémas déjà à jour : [un]");

    await runWith(
      [sheet("Autre fiche"), clean],
      "--support",
      "notes",
      "--force",
    );
    expect(await draw()).toBe(0);
    expect(steps()).toEqual(drawAndReview);

    expect(await draw([], "--force")).toBe(0);
    expect(steps()).toEqual(drawAndReview);
  });

  it("draws nothing from a sheet whose last update failed", async () => {
    await withNotes();
    await runWith(
      [{ error: { code: "claude-failed", message: "x" } }],
      "--support",
      "notes",
      "--force",
    );

    expect(await draw()).toBe(0);

    expect(claude.requests).toEqual([]);
    expect(logs).toContain("Schémas ignorés : [un], pas de fiche prête.");
  });

  it("draws the chapter of --chapter only", async () => {
    await runWith(
      [split("Un", "Deux"), sheet(), clean, sheetOfSlide5(), clean],
      "--support",
      "notes",
    );

    expect(await draw([], "--chapter", "un")).toBe(0);

    expect(steps()).toEqual(drawAndReview);
    expect(await chapterFiles("deux")).not.toContain("diagrams.json");
  });

  it.each<[string, (file: string) => Promise<void>]>([
    ["missing", (file) => rm(file)],
    ["invalid", (file) => writeFile(file, "{")],
  ])("redraws when the file is %s", async (_, damage) => {
    await withNotes();
    await draw();
    await damage(contentFile("un/diagrams.json"));

    expect(await draw()).toBe(0);

    expect(steps()).toEqual(drawAndReview);
    expect((await readDiagrams()).diagrams).toHaveLength(1);
  });

  it.each<[string, Answer, RegExp]>([
    ["no diagram", drawn(), /schéma/],
    ["no title", drawn(diagram({ title: undefined })), /schéma/],
    [
      "too many diagrams",
      drawn(diagram(), diagram(), diagram(), diagram()),
      /schéma/,
    ],
    [
      "an unknown element",
      drawn(diagram({ elements: ["e9"] })),
      /élément inconnu/,
    ],
    ["a complement", drawn(diagram({ elements: ["e2"] })), /Complément/],
  ])("publishes nothing on %s", async (_, answer, reason) => {
    await withNotes();

    expect(await draw([answer])).toBe(1);

    expect(errors[0]).toMatch(reason);
    expect(await chapterFiles()).not.toContain("diagrams.json");
    expect(await readStatus()).toMatchObject({
      state: "failed",
      reason: expect.stringMatching(reason),
    });
    expect(sent).toEqual([
      "Revisio : échec pour « mon-cours ». Supports échoués : 1.",
    ]);
  });

  const failure = (code: ClaudeError["code"]): Answer => ({
    error: { code, message: "panne" },
  });

  it("keeps the previous diagrams when Claude fails (E02-REQ-16)", async () => {
    await withNotes();
    await draw();
    const before = await readFile(contentFile("un/diagrams.json"));

    expect(await draw([failure("claude-failed")], "--force")).toBe(1);

    expect(await readFile(contentFile("un/diagrams.json"))).toEqual(before);
    const status = await readStatus();
    expect(status.state).toBe("failed");
    expect(status.calls).toHaveLength(1);
    expect(status.readyCalls).toHaveLength(2);
    expect(sent).toHaveLength(1);
  });

  it("adds failed sheets and diagrams in one notification", async () => {
    await runWith([split("Un", "Deux"), sheet(), clean], "--support", "notes");
    await rm(contentFile("deux"), { recursive: true });

    expect(
      await runWith([failure("claude-failed"), failure("claude-failed")]),
    ).toBe(1);

    expect(steps()).toEqual([
      "notes",
      "diagrams",
      ...quizAndReview,
      ...cardsAndReview,
    ]);
    expect(sent).toEqual([
      "Revisio : échec pour « mon-cours ». Supports échoués : 2.",
    ]);
  });

  it("starts no other chapter when Claude is unavailable (INV-7)", async () => {
    await runWith(
      [split("Un", "Deux"), sheet(), clean, sheetOfSlide5(), clean],
      "--support",
      "notes",
    );

    expect(await draw([failure("claude-unavailable")])).toBe(1);

    expect(steps()).toEqual(["diagrams"]);
    expect(sent).toEqual([
      "Revisio : échec pour « mon-cours ». Exécution interrompue, supports échoués : 1.",
    ]);
  });

  it("starts no diagram after interrupted sheets", async () => {
    await withNotes();

    expect(await runWith([failure("claude-unavailable")], "--force")).toBe(1);

    expect(steps()).toEqual(["notes"]);
  });

  it("leaves an unreadable state as is, without a call", async () => {
    await withNotes();
    await writeFile(contentFile("un/diagrams.status.json"), "{");

    expect(await draw()).toBe(1);

    expect(claude.requests).toEqual([]);
    expect(await readFile(contentFile("un/diagrams.status.json"), "utf8")).toBe(
      "{",
    );
  });

  it("counts the diagrams apart in the tokens (E02-REQ-15)", async () => {
    await withNotes();
    await draw();
    const lines: string[] = [];

    await tokens(["mon-cours"], {
      contentDir: context.contentDir,
      log: (line) => lines.push(line),
      logError: (line) => lines.push(line),
    });

    // 100 output tokens per call: detection, notes, review, drawing and review
    expect(lines).toContain("- Schémas : 200");
    expect(lines).toContain("- Fiches : 200");
    expect(lines).toContain("Score (QCM et cartes) : 0");
  });
});

/** Notes of the second chapter, which holds slide 5 only. */
function sheetOfSlide5(): Answer {
  return {
    value: {
      sections: [
        {
          title: "Section",
          elements: [
            {
              nature: "course",
              block: { kind: "paragraph", text: "Texte" },
              sources: [{ location: "slide", slide: 5, quote: "Texte 5" }],
            },
          ],
        },
      ],
    },
  };
}

const reviewed = (...verdicts: object[]): Answer => ({ value: { verdicts } });
const repaired = (...repairs: object[]): Answer => ({ value: { repairs } });
/** The drawing that `diagram()` gives, told apart by its title. */
const redrawn = (id: string, title = "Refait") => ({
  id,
  diagram: diagram({ title }),
});
const badSvg = diagram({ title: "Deux", svg: "<svg><script/></svg>" });
const overflow: DiagramRenderResult = {
  ok: true,
  value: {
    width: 760,
    height: 100,
    boxes: [
      { text: "Trop loin", x: 700, y: 10, width: 100, height: 20 },
      { text: "Stock", x: 10, y: 40, width: 60, height: 20 },
      { text: "Flux", x: 40, y: 40, width: 60, height: 20 },
    ],
  },
};
/** The diagrams each call of a step was given. */
const given = (step: string) =>
  claude.requests
    .filter((request) => request.step === step)
    .map(({ input }) =>
      (JSON.parse(input).diagrams as { id: string }[]).map(({ id }) => id),
    );
const titles = async () =>
  (await readDiagrams()).diagrams.map(({ id, title }) => [id, title]);
const partial = () =>
  draw([
    drawn(diagram(), badSvg),
    reviewed(verdict("d1")),
    repaired(),
    repaired(),
  ]);

describe("diagrams checked on their render", () => {
  beforeEach(async () => {
    await withNotes();
  });

  const rendering = (...renders: DiagramRenderResult[]) => {
    const renderer = fakeDiagramRenderer(...renders);
    context = { ...context, diagramRenderer: renderer };
    return renderer;
  };

  it("repairs a layout defect before any review (E02-REQ-10)", async () => {
    const renderer = rendering(overflow);

    expect(
      await draw([drawn(diagram()), repaired(redrawn("d1", "Refait"))]),
    ).toBe(0);

    expect(steps()).toEqual(["diagrams", "diagrams-repair", "diagrams-review"]);
    const [{ defects }] = JSON.parse(claude.requests[1]?.input ?? "").diagrams;
    expect(defects).toEqual([
      "d1 : texte « Trop loin » hors du cadre.",
      "d1 : textes « Stock » et « Flux » qui se chevauchent.",
    ]);
    // What the interface shows: the wrapped diagram
    expect(renderer.svgs[0]).toContain("<style>");
    expect(await titles()).toEqual([["d1", "Refait"]]);
  });

  it("has a new call judge the renders (E02-REQ-11)", async () => {
    expect(await draw([drawn(diagram())])).toBe(0);

    const request = claude.requests[1];
    expect(request).toMatchObject({
      step: "diagrams-review",
      support: "diagrams",
      settings: {
        model: "opus",
        effort: "medium",
        maxTurns: testConfig.claude.maxTurns + 3,
      },
    });
    expect((await readdir(request?.cwd ?? "")).sort()).toEqual([
      "d1.png",
      "slide-2.png",
      "slide-4.png",
    ]);
    const material = JSON.parse(request?.input ?? "");
    expect(material.notes[0].elements).toHaveLength(2);
    expect(material.slides).toHaveLength(2);
    expect(material.diagrams).toEqual([
      {
        id: "d1",
        title: "Titre",
        idea: "Idée",
        alt: "Alternative",
        elements: ["e1"],
        image: "d1.png",
      },
    ]);
  });

  it.each<[string, object[]]>([
    ["missing", [verdict("d1")]],
    ["unknown", [verdict("d1"), verdict("d9")]],
    ["repeated", [verdict("d1"), verdict("d1")]],
    ["repeated beside all", [verdict("d1"), verdict("d2"), verdict("d2")]],
  ])("publishes nothing on a %s verdict (E02-REQ-11)", async (_, verdicts) => {
    expect(
      await draw([drawn(diagram(), diagram()), reviewed(...verdicts)]),
    ).toBe(1);

    expect(await chapterFiles()).not.toContain("diagrams.json");
    expect(await readStatus()).toMatchObject({ state: "failed" });
  });

  it.each<[string, object, DiagramRenderResult[], Answer[]]>([
    ["code", badSvg, [], [reviewed(verdict("d1"))]],
    ["layout", diagram(), [cleanRender, overflow], [reviewed(verdict("d1"))]],
    [
      "review",
      diagram(),
      [],
      [
        reviewed(
          verdict("d1"),
          verdict("d2", { exact: false, reason: "signe inversé" }),
        ),
      ],
    ],
  ])(
    "rewrites and rechecks only the diagram refused by the %s (E02-REQ-12)",
    async (_, second, renders, reviews) => {
      rendering(...renders);

      expect(
        await draw([
          drawn(diagram(), second),
          ...reviews,
          repaired(redrawn("d2"), redrawn("d1", "Non demandé")),
        ]),
      ).toBe(0);

      expect(given("diagrams-repair")).toEqual([["d2"]]);
      expect(given("diagrams-review").at(-1)).toEqual(["d2"]);
      expect(claude.requests.at(-2)?.systemPrompt).toContain("# Réparation");
      expect(await titles()).toEqual([
        ["d1", "Titre"],
        ["d2", "Refait"],
      ]);
      expect(await readStatus()).toMatchObject({ state: "ready" });
    },
  );

  it("writes the accepted ones after two repairs (E02-REQ-13)", async () => {
    expect(await partial()).toBe(1);

    expect(steps()).toEqual([
      "diagrams",
      "diagrams-review",
      "diagrams-repair",
      "diagrams-repair",
    ]);
    expect(await titles()).toEqual([["d1", "Titre"]]);
    const status = await readStatus();
    expect(status).toMatchObject({
      state: "failed",
      reason: expect.stringMatching(/d2 : .*<script>/),
    });
    expect(status.calls.map((call) => call.support)).toEqual(
      Array(4).fill("diagrams"),
    );
    expect(status.readyCalls).toBeUndefined();
    expect(sent).toEqual([
      "Revisio : échec pour « mon-cours ». Supports échoués : 1.",
    ]);
  });

  it("draws a partial version again, then over it", async () => {
    await partial();

    expect(
      await draw([
        drawn(diagram({ title: "Neuf" }), badSvg),
        reviewed(verdict("d1")),
      ]),
    ).toBe(1);

    expect(await titles()).toEqual([["d1", "Neuf"]]);
    expect((await readStatus()).calls).toHaveLength(8);
  });

  it.each([
    ["after a ready status", []],
    ["after a failed update", [{ error: { code: "claude-failed" } }]],
  ])("keeps a ready version %s (E02-REQ-13)", async (_, failures) => {
    await draw();
    for (const failure of failures) {
      await draw([failure as Answer], "--force");
    }
    const before = await readFile(contentFile("un/diagrams.json"));

    expect(
      await draw(
        [drawn(diagram({ title: "Neuf" }), badSvg), reviewed(verdict("d1"))],
        "--force",
      ),
    ).toBe(1);

    expect(await readFile(contentFile("un/diagrams.json"))).toEqual(before);
    expect((await readStatus()).readyCalls).toHaveLength(2);
  });

  it("replaces the ready version of an older sheet", async () => {
    await draw();
    await runWith(
      [sheet("Autre fiche"), clean],
      "--support",
      "notes",
      "--force",
    );

    expect(await partial()).toBe(1);

    expect((await readDiagrams()).notes).toBe(
      await notesHash(notesSchema.parse(await json("un/notes.json"))),
    );
    expect((await readStatus()).readyCalls).toBeUndefined();
  });

  it("keeps the ready calls when a partial write fails", async () => {
    await draw();
    await runWith(
      [sheet("Autre fiche"), clean],
      "--support",
      "notes",
      "--force",
    );
    const before = await readFile(contentFile("un/diagrams.json"));
    const actual = await vi.importActual<
      typeof import("../../src/generation/steps/files.ts")
    >("../../src/generation/steps/files.ts");
    vi.mocked(writeJson).mockImplementation(async (path, data) => {
      if (path.endsWith("diagrams.json")) throw new Error("disque plein");
      return actual.writeJson(path, data);
    });

    try {
      expect(await partial()).toBe(1);
    } finally {
      vi.mocked(writeJson).mockImplementation(actual.writeJson);
    }

    expect(await readFile(contentFile("un/diagrams.json"))).toEqual(before);
    const status = await readStatus();
    expect(status.reason).toContain("disque plein");
    expect(status.readyCalls).toHaveLength(2);
  });

  it("writes nothing when all are refused (E02-REQ-13)", async () => {
    const no = reviewed(verdict("d1", { readable: false }));
    const again = repaired(redrawn("d1"));

    expect(await draw([drawn(diagram()), no, again, no, again, no])).toBe(1);

    expect(given("diagrams-repair")).toEqual([["d1"], ["d1"]]);
    expect(given("diagrams-review")).toHaveLength(3);
    expect(errors[0]).toContain("d1 : tout n'est pas lisible.");
    expect(await chapterFiles()).not.toContain("diagrams.json");
  });

  it("stops the run without Edge (E02-REQ-13)", async () => {
    await runWith(
      [split("Un", "Deux"), sheet(), clean, sheetOfSlide5(), clean],
      "--support",
      "notes",
      "--resplit",
      "--force",
    );
    rendering({
      ok: false,
      error: { code: "edge-absent", message: "introuvable" },
    });

    expect(await draw([drawn(diagram())])).toBe(1);

    expect(steps()).toEqual(["diagrams"]);
    expect(errors[0]).toContain("Microsoft Edge est requis");
    expect(await chapterFiles()).not.toContain("diagrams.json");
    expect(await readStatus()).toMatchObject({ state: "failed" });
    expect(sent).toEqual([
      "Revisio : échec pour « mon-cours ». Exécution interrompue, supports échoués : 1.",
    ]);
  });

  it("repairs only the diagram whose render fails", async () => {
    rendering(cleanRender, {
      ok: false,
      error: { code: "render-failed", message: "page fermée" },
    });

    expect(
      await draw([
        drawn(diagram(), diagram()),
        reviewed(verdict("d1")),
        repaired(redrawn("d2")),
      ]),
    ).toBe(0);

    expect(given("diagrams-repair")).toEqual([["d2"]]);
    expect(claude.requests.at(-2)?.input).toContain(
      "d2 : rendu impossible : page fermée.",
    );
    expect(await titles()).toEqual([
      ["d1", "Titre"],
      ["d2", "Refait"],
    ]);
  });

  it.each<[string, Answer[]]>([
    ["review", [drawn(diagram())]],
    ["repair", [drawn(diagram(), badSvg), reviewed(verdict("d1"))]],
  ])("keeps the previous file when the %s fails (INV-7)", async (_, calls) => {
    await draw();
    const before = await readFile(contentFile("un/diagrams.json"));
    const down: Answer = {
      error: { code: "claude-unavailable", message: "panne" },
    };

    expect(await draw([...calls, down], "--force")).toBe(1);

    expect(await readFile(contentFile("un/diagrams.json"))).toEqual(before);
    expect((await readStatus()).calls).toHaveLength(calls.length + 1);
    expect(sent[0]).toContain("Exécution interrompue");
  });
});
