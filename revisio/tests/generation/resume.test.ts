import { spawnSync } from "node:child_process";
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { supportStatusSchema } from "../../src/format/status.ts";
import {
  diagramsFingerprint,
  type NotesFingerprintInput,
  notesFingerprint,
  quizFingerprint,
} from "../../src/generation/checks/fingerprint.ts";
import {
  type GenerateContext,
  generate,
} from "../../src/generation/generate.ts";
import type {
  ClaudeClient,
  ClaudeError,
  ClaudeRequest,
} from "../../src/generation/ports.ts";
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

const slides = [1, 2, 3, 4].map((n) => ({
  title: `Diapo ${n}`,
  body: [`Texte ${n}`],
}));

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "revisio-resume-"));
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
  await addFile("Livre 1.pptx", buildPptx(slides));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

async function addFile(file: string, content: Uint8Array | string) {
  const path = join(context.coursesDir, "Mon cours", file);
  await mkdir(join(path, ".."), { recursive: true });
  await writeFile(path, content);
}

/** One chapter per slide: `un`, `deux`, `trois`, `quatre`. */
const split: Answer = {
  value: {
    chapters: ["Un", "Deux", "Trois", "Quatre"].map((title, index) => ({
      document: 1,
      firstSlide: index + 1,
      title,
    })),
  },
};

const chapters = ["un", "deux", "trois", "quatre"];

function run(...options: string[]) {
  errors.length = 0;
  logs.length = 0;
  sent.length = 0;
  return generate(["mon-cours", ...options], context);
}

/** Runs with a new fake, which gets the answers in call order. */
function runWith(answers: Answer[], ...options: string[]) {
  claude = fakeClaude(...answers);
  context = { ...context, claude };
  return run(...options);
}

const contentFile = (file: string) =>
  join(context.contentDir, "mon-cours", file);
const readStatus = async (chapter: string) =>
  supportStatusSchema.parse(
    JSON.parse(
      await readFile(contentFile(`${chapter}/notes.status.json`), "utf8"),
    ),
  );
const states = () =>
  Promise.all(
    chapters.map((chapter) =>
      readStatus(chapter).then(
        (status) => status.state,
        () => "absent",
      ),
    ),
  );
/** Titles of the chapters whose notes were asked for. */
const asked = () =>
  claude.requests
    .filter((request) => request.step === "notes")
    .map((request) => JSON.parse(request.input).chapter.title);
const notesFiles = () =>
  Promise.all(
    chapters.map(async (chapter) => {
      const path = contentFile(`${chapter}/notes.json`);
      return [await readFile(path, "utf8"), (await stat(path)).mtimeMs];
    }),
  );
const tally = () => logs.find((line) => line.startsWith("Fiches :"));

const failure = (code: ClaudeError["code"]): Answer => ({
  error: { code, message: "panne" },
});
const ok: Answer = {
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

describe("a second run (E01-REQ-19)", () => {
  it("calls nothing and leaves the files untouched", async () => {
    expect(await runWith([split])).toBe(0);
    expect(tally()).toBe("Fiches : 4 écrite(s), 0 déjà à jour, 0 en échec.");
    const before = await notesFiles();

    expect(await runWith([])).toBe(0);

    expect(claude.requests).toEqual([]);
    expect(await notesFiles()).toEqual(before);
    expect(tally()).toBe("Fiches : 0 écrite(s), 4 déjà à jour, 0 en échec.");
    expect(sent).toEqual([]);
  });

  it("regenerates only the chapter whose slide text changed", async () => {
    await runWith([split]);
    const changed = slides.map((slide, index) =>
      index === 1 ? { ...slide, body: ["Autre texte"] } : slide,
    );
    await addFile("Livre 1.pptx", buildPptx(changed));
    // The changed slide counts as removed then added, at the edge of a chapter
    const placement: Answer = {
      value: { parts: [{ run: 1, firstSlide: 2, chapter: "deux" }] },
    };

    expect(await runWith([placement])).toBe(0);

    expect(asked()).toEqual(["Deux"]);
  });

  it("regenerates only the chapter a student note is attached to", async () => {
    await runWith([split]);
    await addFile("notes/trois.md", "Nouvelle note");

    expect(await runWith([])).toBe(0);

    expect(asked()).toEqual(["Trois"]);
  });

  it("regenerates everything in another language", async () => {
    await runWith([split]);
    await addFile("revisio.json", JSON.stringify({ language: "en" }));

    expect(await runWith([])).toBe(0);

    expect(asked()).toHaveLength(4);
  });

  it("ignores a title, a file name, the model and the effort", async () => {
    await runWith([split]);
    const path = contentFile("course.json");
    const course = JSON.parse(await readFile(path, "utf8"));
    course.chapters[0].title = "Renommé";
    await writeFile(path, JSON.stringify(course));
    await rm(join(context.coursesDir, "Mon cours", "Livre 1.pptx"));
    await addFile("Tome 1.pptx", buildPptx(slides));
    const other = { model: "sonnet", effort: "low" as const };
    context = {
      ...context,
      config: {
        ...testConfig,
        steps: {
          chapters: other,
          notes: other,
          review: other,
          diagrams: other,
          diagramsReview: other,
          quiz: other,
          quizReview: other,
          cards: other,
          cardsReview: other,
        },
      },
    };

    expect(await runWith([])).toBe(0);

    expect(claude.requests).toEqual([]);
  });

  it("renames the document in the sources of kept notes", async () => {
    const cited: Answer = {
      value: {
        sections: [
          {
            title: "Section",
            elements: [
              {
                nature: "course",
                block: { kind: "paragraph", text: "Texte" },
                sources: [
                  { location: "slide", slide: 1, quote: "Texte 1" },
                  { location: "student-notes", file: "un.md", quote: "Note" },
                ],
              },
            ],
          },
        ],
      },
    };
    await addFile("notes/un.md", "Note");
    await runWith([split, cited], "--chapter", "un");
    await rm(join(context.coursesDir, "Mon cours", "Livre 1.pptx"));
    await addFile("Tome 1.pptx", buildPptx(slides));

    expect(await runWith([], "--chapter", "un")).toBe(0);

    expect(claude.requests).toEqual([]);
    const notes = await readFile(contentFile("un/notes.json"), "utf8");
    expect(notes).toContain("Tome 1.pptx");
    expect(notes).not.toContain("Livre 1.pptx");
    expect(notes).toContain("notes/un.md");
  });

  it.each(["invalid", "absent", "without fingerprint"])(
    "regenerates notes that are %s",
    async (state) => {
      await runWith([split]);
      if (state === "invalid") {
        await writeFile(contentFile("un/notes.json"), "{}");
      } else if (state === "absent") {
        await rm(contentFile("un/notes.json"));
      } else {
        const { fingerprint, ...status } = await readStatus("un");
        await writeFile(
          contentFile("un/notes.status.json"),
          JSON.stringify(status),
        );
      }

      expect(await runWith([])).toBe(0);

      expect(asked()).toEqual(["Un"]);
    },
  );
});

describe("diagramsFingerprint (AD-11)", () => {
  const prompts = { draw: "Dessine.", review: "Juge.", repair: "Répare." };
  const inputs = {
    slides: ["1"],
    studentNotes: [],
    language: "fr",
    notes: "hash",
    prompts,
  };
  const of = (change: Partial<typeof prompts> = {}) =>
    diagramsFingerprint({ ...inputs, prompts: { ...prompts, ...change } });

  it.each<[string, Partial<Parameters<typeof diagramsFingerprint>[0]>]>([
    ["slides", { slides: ["2"] }],
    ["student notes", { studentNotes: [{ file: "un.md", text: "Note" }] }],
    ["language", { language: "en" }],
    ["sheet", { notes: "autre" }],
  ])("changes with the %s", (_, change) => {
    expect(diagramsFingerprint({ ...inputs, ...change })).not.toBe(of());
  });

  it.each(["draw", "review", "repair"] as const)(
    "changes with the %s prompt",
    (name) => {
      expect(of({ [name]: "Autre consigne." })).not.toBe(of());
    },
  );
});

describe("quizFingerprint (AD-11)", () => {
  const prompts = { write: "Écris.", review: "Juge.", repair: "Répare." };
  const inputs = {
    slides: ["1"],
    studentNotes: [],
    language: "fr",
    notes: "hash",
    prompts,
  };
  const of = (change: Partial<typeof prompts> = {}) =>
    quizFingerprint({ ...inputs, prompts: { ...prompts, ...change } });

  it.each<[string, Partial<Parameters<typeof quizFingerprint>[0]>]>([
    ["slides", { slides: ["2"] }],
    ["student notes", { studentNotes: [{ file: "un.md", text: "Note" }] }],
    ["language", { language: "en" }],
    ["sheet", { notes: "autre" }],
  ])("changes with the %s", (_, change) => {
    expect(quizFingerprint({ ...inputs, ...change })).not.toBe(of());
  });

  it.each(["write", "review", "repair"] as const)(
    "changes with the %s prompt",
    (name) => {
      expect(of({ [name]: "Autre consigne." })).not.toBe(of());
    },
  );
});

describe("notesFingerprint (AD-11)", () => {
  const inputs: NotesFingerprintInput = {
    slides: ["a", "b"],
    studentNotes: [{ file: "un.md", text: "Note" }],
    language: "fr",
    prompts: { notes: "n\n1", review: "r", repair: "p" },
  };
  const hash = (change: Partial<NotesFingerprintInput>) =>
    notesFingerprint({ ...inputs, ...change });

  it.each<[string, Partial<NotesFingerprintInput>]>([
    ["slide order", { slides: ["b", "a"] }],
    ["note text", { studentNotes: [{ file: "un.md", text: "Autre" }] }],
    ["note file", { studentNotes: [{ file: "deux.md", text: "Note" }] }],
    ["language", { language: "en" }],
    ["writing prompt", { prompts: { ...inputs.prompts, notes: "x" } }],
    ["review prompt", { prompts: { ...inputs.prompts, review: "x" } }],
    ["repair prompt", { prompts: { ...inputs.prompts, repair: "x" } }],
  ])("changes with the %s", (_, change) => {
    expect(hash(change)).not.toBe(hash({}));
  });

  it("ignores the line endings of the prompts", () => {
    const prompts = { ...inputs.prompts, notes: "n\r\n1" };

    expect(hash({ prompts })).toBe(hash({}));
  });
});

describe("selection (E01-REQ-19)", () => {
  it("regenerates everything with --force, without splitting again", async () => {
    await runWith([split]);
    const before = await readFile(contentFile("course.json"));

    expect(await runWith([], "--force", "--support", "notes")).toBe(0);

    expect(asked()).toHaveLength(4);
    expect(claude.requests.map((request) => request.step)).not.toContain(
      "chapters",
    );
    expect(await readFile(contentFile("course.json"))).toEqual(before);
  });

  it("writes the chapter of --chapter only", async () => {
    expect(await runWith([split], "--chapter", "trois")).toBe(0);

    expect(asked()).toEqual(["Trois"]);
    expect(await states()).toEqual(["absent", "absent", "ready", "absent"]);
  });

  it.each<[string[]]>([[[]], [["--split-only"]]])(
    "names an unknown chapter and notifies once (%j)",
    async (more) => {
      expect(await runWith([split], "--chapter", "cinq", ...more)).toBe(1);

      expect(errors[0]).toContain("« cinq »");
      expect(asked()).toEqual([]);
      expect(sent).toHaveLength(1);
    },
  );
});

describe("failures (E01-REQ-18, E01-REQ-12)", () => {
  it("keeps the old notes when a forced regeneration fails", async () => {
    await runWith([split]);
    const before = await readFile(contentFile("un/notes.json"));

    expect(
      await runWith([failure("claude-failed")], "--force", "--chapter", "un"),
    ).toBe(1);

    expect(await readFile(contentFile("un/notes.json"))).toEqual(before);
    expect(await readStatus("un")).toMatchObject({
      state: "failed",
      reason: "panne",
    });
    expect(sent).toHaveLength(1);
    // A failed state is not up to date: the next run tries again
    expect(await runWith([])).toBe(0);
    expect(asked()).toEqual(["Un"]);
  });

  it("goes on after a failed chapter and counts every failure", async () => {
    const answers = [
      split,
      failure("claude-timeout"),
      failure("claude-failed"),
    ];

    expect(await runWith(answers)).toBe(1);

    expect(await states()).toEqual(["failed", "failed", "ready", "ready"]);
    expect(errors).toEqual([
      "[un] panne",
      "[deux] panne",
      "Revisio : échec pour « mon-cours ». Supports échoués : 2.",
    ]);
    expect(sent).toEqual([errors[2]]);
    expect(tally()).toBe("Fiches : 2 écrite(s), 0 déjà à jour, 2 en échec.");
  });

  it("marks a chapter failed on an unexpected error and goes on", async () => {
    await runWith([split], "--split-only");
    const fake = fakeClaude();
    context = {
      ...context,
      claude: {
        ask: <T>(request: ClaudeRequest<T>) => {
          if (JSON.parse(request.input).chapter.title === "Un") {
            throw new Error("boum");
          }
          return fake.ask(request);
        },
      },
    };

    expect(await run()).toBe(1);

    expect(await states()).toEqual(["failed", "ready", "ready", "ready"]);
    expect(errors[0]).toBe("[un] Échec inattendu : Error: boum");
    expect(sent).toHaveLength(1);
  });

  it.each(["claude-unavailable", "claude-not-found"] as const)(
    "stops on %s, then writes only what is missing",
    async (code) => {
      expect(await runWith([split, ok, clean, failure(code)])).toBe(1);

      expect(asked()).toEqual(["Un", "Deux"]);
      expect(await states()).toEqual(["ready", "failed", "absent", "absent"]);
      expect(sent).toEqual([
        "Revisio : échec pour « mon-cours ». Exécution interrompue, supports échoués : 1.",
      ]);

      expect(await runWith([])).toBe(0);

      expect(asked()).toEqual(["Deux", "Trois", "Quatre"]);
      expect(await states()).toEqual(["ready", "ready", "ready", "ready"]);
    },
  );

  it("keeps every call until a ready version (E01-REQ-25)", async () => {
    const one = ["--chapter", "un"];
    await runWith([split, failure("claude-failed")], ...one);
    await runWith([failure("claude-timeout")], ...one);
    await runWith([], ...one);

    expect((await readStatus("un")).calls).toHaveLength(4);

    await runWith([], ...one, "--force");

    expect((await readStatus("un")).calls).toHaveLength(2);
  });
});

describe("calls of the version on disk (E01-REQ-26)", () => {
  const one = ["--chapter", "un"];

  it("keeps them while updates fail, then drops them", async () => {
    await runWith([split], ...one);
    const ready = (await readStatus("un")).calls;
    expect(ready).toHaveLength(2);

    await runWith([failure("claude-failed")], ...one, "--force");

    expect(await readStatus("un")).toMatchObject({
      state: "failed",
      readyCalls: ready,
    });
    expect((await readStatus("un")).calls).toHaveLength(1);

    await runWith([failure("claude-failed")], ...one);

    expect((await readStatus("un")).readyCalls).toEqual(ready);
    expect((await readStatus("un")).calls).toHaveLength(2);

    await runWith([], ...one);

    expect((await readStatus("un")).readyCalls).toBeUndefined();
  });

  it("has none for a support never ready", async () => {
    await runWith([split, failure("claude-failed")], ...one);

    expect((await readStatus("un")).readyCalls).toBeUndefined();
  });
});

/** Counts the calls in flight, each one lasting a few turns of the loop. */
function slowClaude(inner: ClaudeClient) {
  const seen = { current: 0, max: 0 };
  const client: ClaudeClient = {
    async ask<T>(request: ClaudeRequest<T>) {
      seen.max = Math.max(seen.max, ++seen.current);
      await new Promise((resolve) => setTimeout(resolve, 20));
      seen.current--;
      return inner.ask(request);
    },
  };
  return { client, seen };
}

describe("bounded calls (E01-REQ-19)", () => {
  it.each([1, 2, 3])("never has more than %i calls in flight", async (n) => {
    await runWith([split], "--split-only");
    const { client, seen } = slowClaude(fakeClaude());
    context = {
      ...context,
      claude: client,
      config: { ...testConfig, concurrency: n },
    };

    expect(await run()).toBe(0);

    expect(seen.max).toBe(n);
    expect(await states()).toEqual(["ready", "ready", "ready", "ready"]);
  });
});

describe("lock of a course (E01-REQ-20)", () => {
  const locks = async () =>
    (await readdir(context.workDir)).filter((file) => file.includes(".lock-"));

  it("refuses a second run without any call or write", async () => {
    await runWith([split], "--split-only");
    let free = () => {};
    const held = new Promise<void>((resolve) => {
      free = resolve;
    });
    let reached = () => {};
    const started = new Promise<void>((resolve) => {
      reached = resolve;
    });
    const fake = fakeClaude();
    context = {
      ...context,
      claude: {
        async ask<T>(request: ClaudeRequest<T>) {
          reached();
          await held;
          return fake.ask(request);
        },
      },
    };
    const first = run();
    await started;
    const [lock] = await locks();
    const second = fakeClaude();
    const refused: string[] = [];

    const code = await generate(["mon-cours"], {
      ...context,
      claude: second,
      logError: (message) => refused.push(message),
    });

    expect(code).toBe(1);
    expect(second.requests).toEqual([]);
    expect(refused).toHaveLength(1);
    expect(refused[0]).toContain(join(context.workDir, lock as string));
    expect(await locks()).toEqual([lock]);
    expect(sent).toEqual([]);
    free();
    expect(await first).toBe(0);
    expect(await locks()).toEqual([]);
  });

  it("removes the lock of a dead process", async () => {
    const { pid } = spawnSync(process.execPath, ["-e", ""]);
    await mkdir(context.workDir, { recursive: true });
    await writeFile(join(context.workDir, `mon-cours.lock-${pid}-x`), "");

    expect(await runWith([split])).toBe(0);

    expect(await locks()).toEqual([]);
  });

  it("ignores the lock of another course", async () => {
    await mkdir(context.workDir, { recursive: true });
    const other = `mon-cours-2.lock-${process.pid}-x`;
    await writeFile(join(context.workDir, other), "");

    expect(await runWith([split])).toBe(0);

    expect(await locks()).toEqual([other]);
  });

  it("releases the lock of a failed run", async () => {
    await runWith([failure("claude-unavailable")]);

    expect(await locks()).toEqual([]);
  });
});
