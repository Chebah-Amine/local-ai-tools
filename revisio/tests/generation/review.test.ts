import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { notesSchema } from "../../src/format/notes.ts";
import { supportStatusSchema } from "../../src/format/status.ts";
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
let errors: string[];
let sent: string[];
let claude: ReturnType<typeof fakeClaude>;
let context: GenerateContext;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "revisio-review-"));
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
  const folder = join(context.coursesDir, "Mon cours");
  await mkdir(folder, { recursive: true });
  await writeFile(
    join(folder, "Livre 1.pptx"),
    buildPptx([
      { title: "Stocks", body: ["Un stock s’accumule"] },
      { title: "Flux", body: ["Un flux le modifie"] },
    ]),
  );
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

/**
 * Runs the command, which writes the notes again even when up to date; the
 * single chapter is split on the first run.
 */
async function run(...answers: Answer[]) {
  claude = fakeClaude(...answers);
  context = { ...context, claude };
  errors.length = 0;
  sent.length = 0;
  return generate(["mon-cours", "--force"], context);
}

/** First run: the chapter detection, then the answers for the notes. */
const start = (...answers: Answer[]) =>
  run(
    {
      value: {
        chapters: [{ document: 1, firstSlide: 1, title: "Un" }],
      },
    },
    ...answers,
  );

const contentFile = (file: string) =>
  join(context.contentDir, "mon-cours", "un", file);
const json = async (file: string) =>
  JSON.parse(await readFile(contentFile(file), "utf8"));
const readNotes = async () => notesSchema.parse(await json("notes.json"));
const readStatus = async () =>
  supportStatusSchema.parse(await json("notes.status.json"));
const requests = () =>
  claude.requests
    .filter((request) => request.support === "notes")
    .map((request) => ({ ...request, data: JSON.parse(request.input) }));
const steps = () => requests().map((request) => request.step);
const requestsOf = (step: string) =>
  requests().filter((request) => request.step === step);
/** Identifiers each review call was given. */
const reviewed = () =>
  requestsOf("review").map(({ data }) =>
    data.sections.flatMap((section: { elements: { id: string }[] }) =>
      section.elements.map((element) => element.id),
    ),
  );
const published = async () =>
  (await readNotes()).sections.flatMap((section) => section.elements);

const element = (text: string, slide = 1, quote = "Un stock") => ({
  nature: "course",
  block: { kind: "paragraph", text },
  sources: [{ location: "slide", slide, quote }],
});
const good = element("Juste");
const wrong = element("Faux", 2, "Un flux");
const fixed = element("Corrigé", 2, "Un flux");
const invented = element("Inventé", 1, "inventée");

const writing = (...sections: object[][]): Answer => ({
  value: {
    sections: sections.map((elements, index) => ({
      title: `Section ${index + 1}`,
      elements,
    })),
  },
});
const review = (...ids: string[]): Answer => ({
  value: {
    defects: ids.map((id) => ({
      element: id,
      kind: "false-source",
      reason: "La diapo parle d'autre chose.",
    })),
  },
});
const repair = (...repairs: [string, object][]): Answer => ({
  value: { repairs: repairs.map(([id, item]) => ({ id, element: item })) },
});

describe("review of the notes (E01-REQ-16)", () => {
  it("publishes notes without defect after one review", async () => {
    expect(await start(writing([good, wrong]), review())).toBe(0);

    expect(steps()).toEqual(["notes", "review"]);
    const [written, proofread] = requests();
    expect(proofread?.data.slides).toEqual(written?.data.slides);
    expect(proofread?.data.studentNotes).toEqual([]);
    expect(proofread?.data.sections).toEqual([
      {
        title: "Section 1",
        elements: [
          { id: "e1", ...good },
          { id: "e2", ...wrong },
        ],
      },
    ]);
    expect(proofread?.cwd).toBe(written?.cwd);
    expect(proofread?.settings).toEqual({
      ...testConfig.steps.review,
      maxTurns: written?.settings.maxTurns,
      timeoutMs: written?.settings.timeoutMs,
    });
    expect(await readStatus()).toMatchObject({ state: "ready", removals: 0 });
  });
});

describe("repair of the notes (E01-REQ-17)", () => {
  it("records each call before the next one is made (OKR-2)", async () => {
    await start();
    const fake = fakeClaude(writing([good]));
    const seen: string[][] = [];
    context = {
      ...context,
      claude: {
        ask: async (request) => {
          if (request.step === "review") {
            const { state, calls } = await readStatus();
            seen.push([state, ...calls.map((call) => call.step)]);
          }
          return fake.ask(request);
        },
      },
    };

    expect(await generate(["mon-cours", "--force"], context)).toBe(0);

    expect(seen).toEqual([["failed", "notes"]]);
  });

  it("repairs and reviews again the faulty element alone", async () => {
    const code = await start(
      writing([good, wrong]),
      review("e2"),
      // The other identifiers it gives back are ignored
      repair(["e1", element("Réécrit")], ["e2", fixed], ["e9", good]),
      review(),
    );

    expect(code).toBe(0);
    expect(steps()).toEqual(["notes", "review", "repair", "review"]);
    expect(requestsOf("repair")[0]?.data.elements).toEqual([
      {
        id: "e2",
        section: "Section 1",
        element: wrong,
        defects: ["false-source : La diapo parle d'autre chose."],
      },
    ]);
    expect(reviewed()).toEqual([["e1", "e2"], ["e2"]]);
    expect(await published()).toMatchObject([
      { id: "e1", block: { text: "Juste" } },
      { id: "e2", block: { text: "Corrigé" } },
    ]);
    expect(await readStatus()).toMatchObject({
      state: "ready",
      removals: 0,
      calls: [
        { step: "notes" },
        { step: "review" },
        { step: "repair" },
        { step: "review" },
      ],
    });
  });

  it("counts a repair that leaves an element out, without a review", async () => {
    const code = await start(
      writing([good, wrong]),
      review("e2"),
      repair(),
      repair(["e2", fixed]),
      review(),
    );

    expect(code).toBe(0);
    expect(steps()).toEqual(["notes", "review", "repair", "repair", "review"]);
    expect(await published()).toHaveLength(2);
    expect(await readStatus()).toMatchObject({ removals: 0 });
  });

  it("repairs again what the code refuses, without reviewing it", async () => {
    const code = await start(
      writing([good, invented]),
      review(),
      repair(["e2", invented]),
      repair(["e2", fixed]),
      review(),
    );

    expect(code).toBe(0);
    expect(reviewed()).toEqual([["e1"], ["e2"]]);
    expect(
      requestsOf("repair").map(({ data }) => data.elements[0].defects),
    ).toEqual([
      ["citation absente de la diapo 1."],
      ["citation absente de la diapo 1."],
    ]);
  });

  it("removes what stays wrong after two repairs (OKR-3)", async () => {
    const code = await start(
      writing([good], [wrong]),
      review("e2"),
      repair(["e2", wrong]),
      review("e2"),
      repair(["e2", wrong]),
      review("e2"),
    );

    expect(code).toBe(0);
    expect(requestsOf("repair")).toHaveLength(2);
    expect(requestsOf("review")).toHaveLength(3);
    const notes = await readNotes();
    expect(notes.sections).toMatchObject([
      { title: "Section 1", elements: [{ id: "e1" }] },
    ]);
    expect(notes.sections).toHaveLength(1);
    expect(JSON.stringify(notes)).not.toContain("Faux");
    expect(await readStatus()).toMatchObject({ state: "ready", removals: 1 });
    expect(sent).toEqual([]);
  });

  it("fails when no element is left, and keeps the previous notes", async () => {
    await start();
    const before = await readFile(contentFile("notes.json"));

    const code = await run(
      writing([wrong, invented]),
      review("e1"),
      repair(),
      repair(),
    );

    expect(code).toBe(1);
    expect(errors[0]).toMatch(/Fiche vide : 2 élément\(s\)/);
    expect(sent).toHaveLength(1);
    expect(await readFile(contentFile("notes.json"))).toEqual(before);
    expect(await readStatus()).toMatchObject({
      state: "failed",
      reason: expect.stringContaining("Fiche vide"),
      removals: 2,
    });
  });
});

describe("failed review or repair (E01-REQ-16, E01-REQ-17)", () => {
  const failure = (code: "claude-failed" | "claude-timeout"): Answer => ({
    error: { code, message: "panne" },
  });
  const outside: Answer = { value: { defects: "aucun" } };

  it.each<[string, Answer[], string[]]>([
    ["an error of the review", [failure("claude-failed")], ["review"]],
    ["a timeout of the review", [failure("claude-timeout")], ["review"]],
    ["a review outside the schema", [outside], ["review"]],
    ["a defect on an unknown element", [review("e9")], ["review"]],
    [
      "a defect on an element not reviewed again",
      [review("e2"), repair(["e2", fixed]), review("e1")],
      ["review", "repair", "review"],
    ],
    [
      "an error of the repair",
      [review("e2"), failure("claude-failed")],
      ["review", "repair"],
    ],
  ])(
    "publishes nothing on %s, and keeps the calls",
    async (_, answers, made) => {
      await start();
      const before = await readFile(contentFile("notes.json"));

      expect(await run(writing([good, wrong]), ...answers)).toBe(1);

      expect(steps()).toEqual(["notes", ...made]);
      expect(await readFile(contentFile("notes.json"))).toEqual(before);
      const status = await readStatus();
      expect(status.state).toBe("failed");
      expect(status).not.toHaveProperty("removals");
      expect(status.calls.map((call) => call.step)).toEqual(["notes", ...made]);
      expect(sent).toHaveLength(1);
    },
  );
});
