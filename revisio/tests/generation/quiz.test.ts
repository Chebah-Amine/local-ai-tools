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
import { notesHash } from "../../src/format/diagrams.ts";
import { notesSchema } from "../../src/format/notes.ts";
import { quizSchema } from "../../src/format/quiz.ts";
import { supportStatusSchema } from "../../src/format/status.ts";
import { findQuestionDefects } from "../../src/generation/checks/quiz.ts";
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
import { fakeDiagramRenderer } from "../fixtures/diagram-renderer.ts";
import { buildPptx, fakeRenderer } from "../fixtures/pptx.ts";

let root: string;
let errors: string[];
let logs: string[];
let sent: string[];
let claude: ReturnType<typeof fakeClaude>;
let context: GenerateContext;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "revisio-quiz-"));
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
  const folder = join(context.coursesDir, "Mon cours");
  await mkdir(folder, { recursive: true });
  await writeFile(
    join(folder, "Livre 1.pptx"),
    buildPptx(
      [1, 2, 3, 4, 5].map((n) => ({
        title: `Diapo ${n}`,
        body: [`Texte ${n}`],
      })),
    ),
  );
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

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

const complementElement = {
  nature: "complement",
  block: { kind: "paragraph", text: "Ajout hors cours" },
};

/** Notes of one sourced element on `slide`, `e1`, and one complement, `e2`. */
const sheet = (slide = 2, text = "Un stock"): Answer => ({
  value: {
    sections: [
      {
        title: "Section",
        elements: [
          {
            nature: "course",
            block: { kind: "paragraph", text },
            sources: [{ location: "slide", slide, quote: `Texte ${slide}` }],
          },
          complementElement,
        ],
      },
    ],
  },
});
const complementOnly: Answer = {
  value: {
    sections: [{ title: "Section", elements: [complementElement] }],
  },
};
const clean: Answer = { value: { defects: [] } };

const question = (change: object = {}) => ({
  statement: "Qu'est-ce qu'un stock ?",
  choices: ["Une quantité", "Un débit", "Un délai", "Un lien"],
  answer: 0,
  explanation: "Un stock accumule une quantité.",
  elements: ["e1"],
  ...change,
});
const asked = (...questions: object[]): Answer => ({ value: { questions } });
const flagged = (...ids: string[]): Answer => ({
  value: {
    defects: ids.map((id) => ({ question: id, reason: "deux choix justes" })),
  },
});
const repaired = (...ids: string[]): Answer => ({
  value: {
    repairs: ids.map((id) => ({
      id,
      question: question({ statement: `Question refaite ${id}` }),
    })),
  },
});
const failure = (code: ClaudeError["code"]): Answer => ({
  error: { code, message: "panne" },
});

/** Chapters with their notes and no other support. */
const withNotes = () =>
  runWith([split("Un"), sheet(), clean], "--support", "notes");
const withTwoChapters = () =>
  runWith(
    [split("Un", "Deux"), sheet(), clean, sheet(5), clean],
    "--support",
    "notes",
  );
const quiz = (answers: Answer[] = [], ...options: string[]) =>
  runWith(answers, "--support", "quiz", ...options);

const contentFile = (file: string) =>
  join(context.contentDir, "mon-cours", file);
const json = async (file: string) =>
  JSON.parse(await readFile(contentFile(file), "utf8"));
const readQuiz = async (chapter = "un") =>
  quizSchema.parse(await json(`${chapter}/quiz.json`));
const readStatus = async (chapter = "un") =>
  supportStatusSchema.parse(await json(`${chapter}/quiz.status.json`));
const steps = () => claude.requests.map((request) => request.step);
const chapterFiles = async (chapter = "un") =>
  (await readdir(contentFile(chapter))).sort();
/** The questions each call of a step was given. */
const given = (step: string) =>
  claude.requests
    .filter((request) => request.step === step)
    .map(({ input }) =>
      (JSON.parse(input).questions as { id: string }[]).map(({ id }) => id),
    );
const quizAndReview = ["quiz", "quiz-review"];

describe("quiz of a chapter", () => {
  it("writes the quiz and its state without another support (E03-REQ-08)", async () => {
    await withNotes();

    expect(await quiz([asked(question())])).toBe(0);

    expect(steps()).toEqual(quizAndReview);
    expect(await chapterFiles()).toEqual([
      "notes.json",
      "notes.status.json",
      "quiz.json",
      "quiz.status.json",
    ]);
    const written = await readQuiz();
    expect(written.notes).toBe(
      await notesHash(notesSchema.parse(await json("un/notes.json"))),
    );
    expect(written.questions.map(({ id }) => id)).toEqual(["q1"]);
    expect(await readStatus()).toMatchObject({
      state: "ready",
      removals: 0,
      fingerprint: expect.any(String),
      calls: [
        { support: "quiz", step: "quiz" },
        { support: "quiz", step: "quiz-review" },
      ],
    });
    expect(logs).toContain(
      "QCM : 1 chapitre(s) écrit(s), 0 déjà à jour, 0 en échec.",
    );
  });

  it("writes the quiz after the diagrams in a full run (E03-REQ-08)", async () => {
    expect(await runWith([split("Un"), sheet(), clean])).toBe(0);

    expect(steps()).toEqual([
      "chapters",
      "notes",
      "review",
      "diagrams",
      "diagrams-review",
      ...quizAndReview,
      "cards",
      "cards-review",
    ]);
  });

  it("asks nothing with --support notes (E03-REQ-09)", async () => {
    await withNotes();

    expect(steps()).not.toContain("quiz");
  });

  it("skips and names a chapter without a ready sheet (E03-REQ-09)", async () => {
    await runWith(
      [split("Un", "Deux"), sheet(), clean, failure("claude-failed")],
      "--support",
      "notes",
    );

    expect(await quiz()).toBe(0);

    expect(steps()).toEqual(quizAndReview);
    expect(logs).toContain("QCM ignorés : [deux], pas de fiche prête.");
    expect(await chapterFiles("deux")).toEqual(["notes.status.json"]);
    expect(sent).toEqual([]);
  });

  it("asks nothing about complements only (INV-1)", async () => {
    await runWith([split("Un"), complementOnly], "--support", "notes");

    expect(await quiz()).toBe(0);

    expect(claude.requests).toEqual([]);
    expect(logs).toContain(
      "QCM ignorés : [un], la fiche ne contient que des Compléments.",
    );
  });

  it("writes the quiz when Edge is missing (E03-REQ-08)", async () => {
    await withNotes();
    context = {
      ...context,
      diagramRenderer: fakeDiagramRenderer({
        ok: false,
        error: { code: "edge-absent", message: "introuvable" },
      }),
    };

    expect(await runWith([])).toBe(1);

    expect(steps()).toEqual([
      "diagrams",
      ...quizAndReview,
      "cards",
      "cards-review",
    ]);
    expect((await readQuiz()).questions).toHaveLength(1);
    expect(sent).toEqual([
      "Revisio : échec pour « mon-cours ». Exécution interrompue, supports échoués : 1.",
    ]);
  });

  it("gives Claude the sheet alone, in an empty folder (E03-REQ-10)", async () => {
    await withNotes();

    await quiz();

    const [request, review] = claude.requests;
    expect(await readdir(request?.cwd ?? "")).toEqual([]);
    expect(JSON.parse(request?.input ?? "")).toEqual({
      language: "fr",
      chapter: { title: "Un" },
      maxQuestions: 18,
      notes: [
        {
          title: "Section",
          elements: [
            {
              id: "e1",
              nature: "course",
              block: { kind: "paragraph", text: "Un stock" },
            },
          ],
        },
      ],
    });
    for (const sent of [request?.input, review?.input]) {
      expect(sent).not.toMatch(/sources|quote|Texte 2|Livre 1|Ajout hors/);
    }
    expect(request?.settings).toMatchObject({
      ...testConfig.steps.quiz,
      maxTurns: testConfig.claude.maxTurns,
    });
  });

  it("gives Claude what the course got wrong (E03-REQ-10)", async () => {
    const correction = {
      nature: "correction",
      block: { kind: "paragraph", text: "Un stock accumule" },
      statement: "Un stock est un débit",
      reason: "Confusion",
      sources: [{ location: "slide", slide: 2, quote: "Texte 2" }],
    };
    await runWith(
      [
        split("Un"),
        { value: { sections: [{ title: "S", elements: [correction] }] } },
        clean,
      ],
      "--support",
      "notes",
    );

    await quiz();

    const { sources, ...sent } = correction;
    expect(JSON.parse(claude.requests[0]?.input ?? "").notes).toEqual([
      { title: "S", elements: [{ id: "e1", ...sent }] },
    ]);
  });

  it("asks and keeps no more than the configured count (E03-REQ-12)", async () => {
    await withNotes();
    context = { ...context, config: { ...testConfig, maxQuestions: 2 } };

    await quiz([asked(question(), question(), question())]);

    expect(JSON.parse(claude.requests[0]?.input ?? "").maxQuestions).toBe(2);
    expect((await readQuiz()).questions).toHaveLength(2);
  });

  it("reviews with its own settings", async () => {
    await withNotes();
    context = {
      ...context,
      config: {
        ...testConfig,
        steps: {
          ...testConfig.steps,
          quizReview: { model: "sonnet", effort: "low" },
        },
      },
    };

    await quiz();

    expect(claude.requests.map(({ settings }) => settings.model)).toEqual([
      testConfig.steps.quiz.model,
      "sonnet",
    ]);
  });

  it.each<[string, object]>([
    ["three choices", { choices: ["a1", "b1", "c1"] }],
    ["five choices", { choices: ["a1", "b1", "c1", "d1", "e1"] }],
    ["a duplicate choice", { choices: ["Un débit", " un  DÉBIT", "c", "d"] }],
    ["an answer under 0", { answer: -1 }],
    ["an answer over 3", { answer: 4 }],
    ["a long statement", { statement: "x".repeat(301) }],
    ["a long explanation", { explanation: "x".repeat(301) }],
    ["a long choice", { choices: ["x".repeat(151), "b", "c", "d"] }],
    ["an empty statement", { statement: " " }],
    ["an empty choice", { choices: ["", "b", "c", "d"] }],
    [
      "choices that differ by marks only",
      { choices: ["stock", "**stock**", "c", "d"] },
    ],
    ["no citation", { elements: [] }],
    ["an unknown element", { elements: ["e9"] }],
    ["a complement", { elements: ["e2"] }],
  ])(
    "repairs only the question with %s (E03-REQ-11, 13, 14)",
    async (_, change) => {
      await withNotes();

      expect(
        await quiz([
          asked(question(), question(change)),
          clean,
          repaired("q2"),
        ]),
      ).toBe(0);

      expect(steps()).toEqual([
        "quiz",
        "quiz-review",
        "quiz-repair",
        "quiz-review",
      ]);
      expect(given("quiz-repair")).toEqual([["q2"]]);
      expect(given("quiz-review")).toEqual([["q1"], ["q2"]]);
      expect(claude.requests[2]?.systemPrompt).toContain("# Réparation");
      expect((await readQuiz()).questions).toHaveLength(2);
    },
  );

  it("keeps the first questions of a surplus, unreviewed beyond (E03-REQ-12)", async () => {
    await withNotes();
    const surplus = Array.from({ length: 20 }, (_, index) =>
      question({ statement: `Question ${index + 1}` }),
    );

    expect(await quiz([asked(...surplus)])).toBe(0);

    expect(given("quiz-review")[0]).toHaveLength(18);
    expect((await readQuiz()).questions.at(-1)?.statement).toBe("Question 18");
    expect((await readStatus()).removals).toBe(0);
  });

  it("moves the right choice, the same way on each run (E03-REQ-15)", async () => {
    await withNotes();
    const questions = Array.from({ length: 8 }, (_, index) =>
      question({ statement: `Question ${index}` }),
    );
    await quiz([asked(...questions)]);
    const first = await readQuiz();

    await quiz([asked(...questions)], "--force");

    expect(await readQuiz()).toEqual(first);
    expect(
      new Set(first.questions.map(({ answer }) => answer)).size,
    ).toBeGreaterThan(1);
    for (const { choices, answer } of first.questions) {
      expect(choices[answer]).toBe("Une quantité");
    }
  });

  it("removes a question still wrong after two repairs (E03-REQ-16, 17, 18)", async () => {
    await withNotes();

    expect(
      await quiz([
        asked(question(), question()),
        flagged("q2"),
        repaired("q2"),
        flagged("q2"),
        repaired("q2"),
        flagged("q2"),
      ]),
    ).toBe(0);

    expect(claude.requests).toHaveLength(6);
    expect(claude.requests[2]?.input).toContain("q2 : deux choix justes");
    expect((await readQuiz()).questions.map(({ id }) => id)).toEqual(["q1"]);
    expect(await readStatus()).toMatchObject({ state: "ready", removals: 1 });
  });

  it("fails on a review that names an unknown question (E03-REQ-16)", async () => {
    await withNotes();

    expect(await quiz([asked(question()), flagged("q9")])).toBe(1);

    expect(await chapterFiles()).not.toContain("quiz.json");
    expect(await readStatus()).toMatchObject({
      state: "failed",
      reason: expect.stringContaining("q9"),
    });
  });

  it("keeps the previous quiz when every question is faulty (E03-REQ-19)", async () => {
    await withNotes();
    await quiz();
    const before = await readFile(contentFile("un/quiz.json"));

    expect(await quiz([asked(question({ elements: ["e9"] }))], "--force")).toBe(
      1,
    );

    expect(await readFile(contentFile("un/quiz.json"))).toEqual(before);
    const status = await readStatus();
    expect(status).toMatchObject({ state: "failed", removals: 1 });
    expect(status.readyCalls).toHaveLength(2);
  });

  it("redoes only what changed, or with --force (E03-REQ-20)", async () => {
    await withNotes();
    await quiz();

    expect(await quiz()).toBe(0);
    expect(claude.requests).toEqual([]);
    expect(logs).toContain("QCM déjà à jour : [un]");

    expect(await quiz([], "--force")).toBe(0);
    expect(steps()).toEqual(quizAndReview);

    await runWith(
      [sheet(2, "Autre fiche"), clean],
      "--support",
      "notes",
      "--force",
    );
    expect(await quiz()).toBe(0);
    expect(steps()).toEqual(quizAndReview);
  });

  it.each(["claude-failed", "claude-unavailable"] as const)(
    "notifies once, counting the support, on %s (E03-REQ-21)",
    async (code) => {
      await withTwoChapters();

      expect(await quiz([failure(code)])).toBe(1);

      const down = code === "claude-unavailable";
      expect(steps()).toEqual(down ? ["quiz"] : ["quiz", ...quizAndReview]);
      expect(sent).toEqual([
        `Revisio : échec pour « mon-cours ». ${down ? "Exécution interrompue, supports" : "Supports"} échoués : 1.`,
      ]);
    },
  );

  it("starts no quiz when Claude went down on the diagrams (E03-REQ-21)", async () => {
    await withNotes();

    expect(await runWith([failure("claude-unavailable")])).toBe(1);

    expect(steps()).toEqual(["diagrams"]);
  });

  it("counts the calls and the questions (E03-REQ-22)", async () => {
    await withNotes();
    await quiz([asked(question(), question())]);
    const lines: string[] = [];

    await tokens(["mon-cours"], {
      contentDir: context.contentDir,
      log: (line) => lines.push(line),
      logError: (line) => lines.push(line),
    });

    // 100 output tokens per call: the quiz and its review
    expect(lines).toContain("- QCM : 200");
    expect(lines).toContain("  questions : 2 (référence 74)");
  });
});

describe("choices named in an explanation (E03-REQ-15)", () => {
  const notes = notesSchema.parse({
    formatVersion: 1,
    sections: [
      {
        title: "Section",
        elements: [{ id: "e1", ...complementElement, nature: "complement" }],
      },
    ],
  });
  const named = (explanation: string) =>
    findQuestionDefects("q1", question({ explanation }), notes).some((defect) =>
      defect.includes("lettre ou son rang"),
    );

  it.each([
    "La réponse B est juste.",
    "Le choix 2 convient.",
    "Voir la proposition (C).",
    "La deuxième réponse est juste.",
    "La dernière option convient.",
    "Le premier choix confond stock et flux.",
    "Le dernier choix est faux.",
    "Les deux premières réponses sont fausses.",
    "Les derniers choix sont faux.",
    "Answer D is right.",
    "The first choice is right.",
    "La réponse est B.",
    "La bonne réponse est : C",
    "The answer is D.",
    "Réponse : A",
    "La réponse (b) convient.",
    "La 2e réponse est juste.",
    "La 1re option convient.",
  ])("refuses « %s »", (explanation) => {
    expect(named(explanation)).toBe(true);
  });

  it.each([
    "La réponse a été donnée par le marché.",
    "Le choix 2024 reste ouvert.",
    "Le premier flux remplit le stock.",
    "L'option 1,5 fois plus chère l'emporte.",
    "La réponse est 2 fois plus rapide.",
    "La réponse est a priori lente.",
  ])("accepts « %s »", (explanation) => {
    expect(named(explanation)).toBe(false);
  });

  it("stays fast on a very long run of spaces", () => {
    expect(named(`réponse${" ".repeat(200_000)}x`)).toBe(false);
  });
});
