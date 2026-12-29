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
import { cardsSchema } from "../../src/format/cards.ts";
import { notesHash } from "../../src/format/diagrams.ts";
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
import { fakeDiagramRenderer } from "../fixtures/diagram-renderer.ts";
import { buildPptx, fakeRenderer } from "../fixtures/pptx.ts";

let root: string;
let logs: string[];
let sent: string[];
let claude: ReturnType<typeof fakeClaude>;
let context: GenerateContext;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "revisio-cards-"));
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
    logError: () => {},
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

const card = (change: object = {}) => ({
  front: "Stock ?",
  back: "Une quantité accumulée.",
  elements: ["e1"],
  ...change,
});
const other = (change: object = {}) => card({ front: "Flux ?", ...change });
const written = (...cards: object[]): Answer => ({ value: { cards } });
const flagged = (...ids: string[]): Answer => ({
  value: {
    defects: ids.map((id) => ({ card: id, reason: "verso faux" })),
  },
});
const repaired = (id: string, change: object = {}): Answer => ({
  value: {
    repairs: [{ id, card: card({ front: `Recto refait ${id}`, ...change }) }],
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
const cards = (answers: Answer[] = [], ...options: string[]) =>
  runWith(answers, "--support", "cards", ...options);

const contentFile = (file: string) =>
  join(context.contentDir, "mon-cours", file);
const json = async (file: string) =>
  JSON.parse(await readFile(contentFile(file), "utf8"));
const readCards = async (chapter = "un") =>
  cardsSchema.parse(await json(`${chapter}/cards.json`));
const readStatus = async (chapter = "un") =>
  supportStatusSchema.parse(await json(`${chapter}/cards.status.json`));
const steps = () => claude.requests.map((request) => request.step);
const chapterFiles = async (chapter = "un") =>
  (await readdir(contentFile(chapter))).sort();
/** The cards each call of a step was given. */
const given = (step: string) =>
  claude.requests
    .filter((request) => request.step === step)
    .map(({ input }) =>
      (JSON.parse(input).cards as { id: string }[]).map(({ id }) => id),
    );
const cardsAndReview = ["cards", "cards-review"];

describe("cards of a chapter", () => {
  it("writes the cards and their state without another call (E04-REQ-02)", async () => {
    await withNotes();

    expect(await cards([written(card(), other())])).toBe(0);

    expect(steps()).toEqual(cardsAndReview);
    expect(await chapterFiles()).toEqual([
      "cards.json",
      "cards.status.json",
      "notes.json",
      "notes.status.json",
    ]);
    const file = await readCards();
    expect(file.notes).toBe(
      await notesHash(notesSchema.parse(await json("un/notes.json"))),
    );
    expect(file.cards).toEqual([
      { id: "c1", ...card() },
      { id: "c2", ...other() },
    ]);
    expect(await readStatus()).toMatchObject({
      state: "ready",
      removals: 0,
      fingerprint: expect.any(String),
      calls: [
        { support: "cards", step: "cards" },
        { support: "cards", step: "cards-review" },
      ],
    });
    expect(logs).toContain("Cartes écrites : content/mon-cours/un/cards.json");
    expect(logs).toContain(
      "Cartes : 1 chapitre(s) écrit(s), 0 déjà à jour, 0 en échec.",
    );
  });

  it("writes the cards after the quizzes in a full run (E04-REQ-02)", async () => {
    expect(await runWith([split("Un"), sheet(), clean])).toBe(0);

    expect(steps().slice(-4)).toEqual([
      "quiz",
      "quiz-review",
      ...cardsAndReview,
    ]);
  });

  it("ignores and names the chapters with nothing to write from (E04-REQ-02)", async () => {
    await runWith(
      [split("Un", "Deux"), complementOnly, clean, failure("claude-failed")],
      "--support",
      "notes",
    );

    expect(await cards()).toBe(0);

    expect(claude.requests).toEqual([]);
    expect(logs).toContain(
      "Cartes ignorées : [un], la fiche ne contient que des Compléments.",
    );
    expect(logs).toContain("Cartes ignorées : [deux], pas de fiche prête.");
    expect(sent).toEqual([]);
  });

  it("gives Claude the sheet alone, in an empty folder (E04-REQ-01, 04)", async () => {
    await withNotes();

    await cards();

    const [request, review] = claude.requests;
    expect(await readdir(request?.cwd ?? "")).toEqual([]);
    expect(JSON.parse(request?.input ?? "")).toEqual({
      language: "fr",
      chapter: { title: "Un" },
      maxCards: 36,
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
    for (const input of [request?.input, review?.input]) {
      expect(input).not.toMatch(/sources|quote|Texte 2|Livre 1|Ajout hors/);
    }
  });

  it("writes with sonnet and reviews with opus (E04-REQ-16)", async () => {
    await withNotes();

    await cards();

    expect(claude.requests.map(({ settings }) => settings)).toMatchObject([
      { model: "sonnet", effort: "medium" },
      { model: "opus", effort: "medium" },
    ]);
  });

  it("keeps the first cards of a surplus, without repair (E04-REQ-05)", async () => {
    await withNotes();
    const surplus = Array.from({ length: 40 }, (_, index) =>
      card({ front: `Terme ${index + 1}` }),
    );

    expect(await cards([written(...surplus)])).toBe(0);

    expect(steps()).toEqual(cardsAndReview);
    expect(given("cards-review")[0]).toHaveLength(36);
    expect((await readCards()).cards.at(-1)?.front).toBe("Terme 36");
    expect((await readStatus()).removals).toBe(0);
  });

  it.each<[string, object]>([
    ["an unknown element", { elements: ["e9"] }],
    ["a complement", { elements: ["e2"] }],
    ["no citation", { elements: [] }],
    ["a long front", { front: "x".repeat(201) }],
    ["a long back", { back: "x".repeat(301) }],
    ["an empty front", { front: " " }],
    ["an empty back", { back: "" }],
    ["a back of marks alone", { back: "** **" }],
    ["the front of another card", { front: " **`stock`**   ? " }],
  ])(
    "repairs only the card with %s (E04-REQ-06, 07, 08)",
    async (_, change) => {
      await withNotes();

      expect(
        await cards([written(card(), other(change)), clean, repaired("c2")]),
      ).toBe(0);

      expect(given("cards-repair")).toEqual([["c2"]]);
      expect(given("cards-review")).toEqual([["c1"], ["c2"]]);
      expect(claude.requests[2]?.systemPrompt).toContain("# Réparation");
      expect(claude.requests[2]?.settings).toMatchObject({
        model: "sonnet",
        effort: "medium",
      });
      expect(JSON.parse(claude.requests[2]?.input ?? "").cards).toEqual([
        { id: "c2", card: other(change), defects: expect.any(Array) },
      ]);
      expect((await readCards()).cards).toHaveLength(2);
    },
  );

  it("refuses a rewritten card that matches a sound one (E04-REQ-08)", async () => {
    await withNotes();
    const duplicate = repaired("c1", { front: "Flux ?" });

    expect(
      await cards([
        written(card({ elements: [] }), other()),
        clean,
        duplicate,
        duplicate,
      ]),
    ).toBe(0);

    expect(claude.requests[3]?.input).toContain(
      "c1 : même recto qu'une autre carte.",
    );
    expect((await readCards()).cards.map(({ id }) => id)).toEqual(["c2"]);
  });

  it("removes a card still flagged after two repairs (E04-REQ-09, 10)", async () => {
    await withNotes();

    expect(
      await cards([
        written(card(), other()),
        flagged("c2"),
        repaired("c2"),
        flagged("c2"),
        repaired("c2"),
        flagged("c2"),
      ]),
    ).toBe(0);

    expect(claude.requests).toHaveLength(6);
    expect((await readCards()).cards.map(({ id }) => id)).toEqual(["c1"]);
    expect(await readStatus()).toMatchObject({ state: "ready", removals: 1 });
  });

  it("fails on a review that names an unknown card (E04-REQ-09)", async () => {
    await withNotes();

    expect(await cards([written(card()), flagged("c9")])).toBe(1);

    expect(await chapterFiles()).not.toContain("cards.json");
    expect(await readStatus()).toMatchObject({
      state: "failed",
      reason: "La relecture des cartes nomme une carte inconnue : « c9 ».",
    });
  });

  it("keeps the previous cards when every card is faulty (E04-REQ-12)", async () => {
    await withNotes();
    await cards();
    const before = await readFile(contentFile("un/cards.json"));

    expect(await cards([written(card({ elements: ["e9"] }))], "--force")).toBe(
      1,
    );

    expect(await readFile(contentFile("un/cards.json"))).toEqual(before);
    expect(await readStatus()).toMatchObject({
      state: "failed",
      removals: 1,
      reason: expect.stringContaining("Aucune carte valide"),
    });
    expect(sent).toHaveLength(1);
  });

  it("redoes only what changed, or with --force (E04-REQ-13)", async () => {
    await withNotes();
    await cards();

    expect(await cards()).toBe(0);
    expect(claude.requests).toEqual([]);
    expect(logs).toContain("Cartes déjà à jour : [un]");

    expect(await cards([], "--force")).toBe(0);
    expect(steps()).toEqual(cardsAndReview);

    await runWith(
      [sheet(2, "Autre fiche"), clean],
      "--support",
      "notes",
      "--force",
    );
    expect(await cards()).toBe(0);
    expect(steps()).toEqual(cardsAndReview);
  });

  it.each(["claude-failed", "claude-unavailable"] as const)(
    "notifies once, counting the support, on %s (E04-REQ-14)",
    async (code) => {
      await withTwoChapters();

      expect(await cards([failure(code)])).toBe(1);

      const down = code === "claude-unavailable";
      expect(steps()).toEqual(down ? ["cards"] : ["cards", ...cardsAndReview]);
      expect(sent).toEqual([
        `Revisio : échec pour « mon-cours ». ${down ? "Exécution interrompue, supports" : "Supports"} échoués : 1.`,
      ]);
    },
  );

  it("starts no cards when Claude went down on the quizzes (E04-REQ-14)", async () => {
    await withNotes();
    await runWith([], "--support", "diagrams");

    expect(await runWith([failure("claude-unavailable")])).toBe(1);

    expect(steps()).toEqual(["quiz"]);
  });

  it("shows the cards in the score (E04-REQ-19)", async () => {
    await withNotes();
    await cards([written(card(), other())]);
    const lines: string[] = [];

    await tokens(["mon-cours"], {
      contentDir: context.contentDir,
      log: (line) => lines.push(line),
      logError: (line) => lines.push(line),
    });

    // 100 output tokens per call: the cards and their review
    expect(lines).toContain("- Cartes : 200");
    expect(lines).toContain("  cartes : 2 (référence 142)");
  });
});
