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
import { diagramsSchema, notesHash } from "../../src/format/diagrams.ts";
import { notesSchema } from "../../src/format/notes.ts";
import { supportStatusSchema } from "../../src/format/status.ts";
import {
  type GenerateContext,
  generate,
} from "../../src/generation/generate.ts";
import type { ClaudeError } from "../../src/generation/ports.ts";
import { tokens } from "../../src/generation/steps/score.ts";
import {
  type Answer,
  fakeClaude,
  fakeCodeVersion,
  testConfig,
} from "../fixtures/claude.ts";
import { buildPptx, fakeRenderer } from "../fixtures/pptx.ts";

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
    ]);
    expect(logs).toContain(
      "Schémas : 1 chapitre(s) écrit(s), 0 déjà à jour, 0 en échec.",
    );
  });

  it("calls no sheet when the notes are up to date (E02-REQ-01, 03)", async () => {
    await withNotes();
    const before = await readFile(contentFile("un/notes.json"));

    expect(await runWith([])).toBe(0);

    expect(steps()).toEqual(["diagrams"]);
    expect(await readFile(contentFile("un/notes.json"))).toEqual(before);
  });

  it("writes the diagrams and their state without a sheet call", async () => {
    await withNotes();
    const before = await readFile(contentFile("un/notes.json"));

    expect(await draw([drawn(diagram(), diagram({ title: "Deux" }))])).toBe(0);

    expect(steps()).toEqual(["diagrams"]);
    const written = await readDiagrams();
    expect(written.diagrams.map(({ id }) => id)).toEqual(["d1", "d2"]);
    expect(written.diagrams[0]).toEqual({ id: "d1", ...diagram() });
    expect(written.notes).toBe(
      await notesHash(notesSchema.parse(await json("un/notes.json"))),
    );
    expect(await readStatus()).toMatchObject({
      state: "ready",
      fingerprint: expect.any(String),
      calls: [{ support: "diagrams", step: "diagrams" }],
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

    expect(steps()).toEqual(["diagrams"]);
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
    expect(steps()).toEqual(["diagrams"]);

    expect(await draw([], "--force")).toBe(0);
    expect(steps()).toEqual(["diagrams"]);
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
    [
      "one forbidden SVG among two",
      drawn(diagram(), diagram({ svg: "<svg><script/></svg>" })),
      /d2 : .*<script>/,
    ],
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
    expect(status.readyCalls).toHaveLength(1);
    expect(sent).toHaveLength(1);
  });

  it("adds failed sheets and diagrams in one notification", async () => {
    await runWith([split("Un", "Deux"), sheet(), clean], "--support", "notes");
    await rm(contentFile("deux"), { recursive: true });

    expect(
      await runWith([failure("claude-failed"), failure("claude-failed")]),
    ).toBe(1);

    expect(steps()).toEqual(["notes", "diagrams"]);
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

    // 100 output tokens per call: one detection, notes, review and diagrams
    expect(lines).toContain("- Schémas : 100");
    expect(lines).toContain("Score sans les schémas : 300");
    expect(lines).toContain("Score avec les schémas : 400");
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
