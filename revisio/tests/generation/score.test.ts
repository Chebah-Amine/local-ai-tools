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
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ClaudeCall } from "../../src/format/status.ts";
import { compareRuns } from "../../src/generation/checks/score.ts";
import { tokens } from "../../src/generation/steps/score.ts";
import { fakeCall } from "../fixtures/claude.ts";

let root: string;
let logs: string[];
let errors: string[];

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "revisio-score-"));
  logs = [];
  errors = [];
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const run = (...args: string[]) =>
  tokens(args, {
    contentDir: root,
    log: (message) => logs.push(message),
    logError: (message) => errors.push(message),
  });

async function write(file: string, data: unknown) {
  const path = join(root, "mon-cours", file);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, typeof data === "string" ? data : JSON.stringify(data));
}

const call = (
  outputTokens: number,
  more: Partial<ClaudeCall> = {},
): ClaudeCall => ({
  ...fakeCall,
  outputTokens,
  inputTokens: 10,
  cacheReadTokens: 2,
  cacheCreationTokens: 1,
  ...more,
});

/** Two chapters with a slide each, and one retired. */
const course = {
  formatVersion: 1,
  slug: "mon-cours",
  title: "Mon cours",
  language: "fr",
  documents: [
    {
      file: "a.pptx",
      slides: [
        { id: "s1", position: 1, fingerprint: "1" },
        { id: "s2", position: 2, fingerprint: "2" },
      ],
    },
  ],
  chapters: [
    { id: "un", title: "Un", document: "a.pptx", slides: ["s1"] },
    { id: "deux", title: "Deux", document: "a.pptx", slides: ["s2"] },
    {
      id: "parti",
      title: "Parti",
      document: "a.pptx",
      slides: [],
      lastSlides: ["s0"],
    },
  ],
};

const splitStatus = (more: object = {}) => ({
  formatVersion: 1,
  state: "ready",
  pendingDocuments: [],
  calls: [call(100), call(200)],
  ...more,
});

const notes = {
  formatVersion: 1,
  sections: [
    {
      title: "Section",
      elements: [
        {
          id: "e1",
          nature: "complement",
          block: { kind: "paragraph", text: "Explication" },
        },
      ],
    },
  ],
};

const diagrams = {
  formatVersion: 1,
  notes: "hash",
  diagrams: [
    {
      id: "d1",
      title: "Titre",
      idea: "Idée",
      alt: "Alternative",
      elements: ["e1"],
      svg: "<svg/>",
    },
  ],
};

const status = (
  calls: ClaudeCall[],
  state: "ready" | "failed" = "ready",
  readyCalls?: ClaudeCall[],
) => ({ formatVersion: 1, state, calls, readyCalls });

async function support(
  chapter: string,
  name: string,
  calls: ClaudeCall[],
  state: "ready" | "failed" = "ready",
  readyCalls?: ClaudeCall[],
) {
  await write(
    `${chapter}/${name}.status.json`,
    status(calls, state, readyCalls),
  );
  const files: Record<string, object> = { notes, diagrams };
  await write(`${chapter}/${name}.json`, files[name] ?? {});
}

/** Every support of both chapters ready, 1 000 output tokens each. */
async function complete() {
  await write("course.json", course);
  await write("course.status.json", splitStatus());
  for (const chapter of ["un", "deux"]) {
    for (const name of ["notes", "diagrams", "quiz", "cards"]) {
      await support(chapter, name, [call(1000)]);
    }
  }
}

async function snapshot() {
  const entries = await readdir(root, { recursive: true });
  return Promise.all(
    entries.sort().map(async (entry) => {
      const path = join(root, entry);
      const info = await stat(path);
      return info.isFile()
        ? [entry, await readFile(path, "utf8"), info.mtimeMs]
        : [entry];
    }),
  );
}

const line = (start: string) => logs.find((item) => item.startsWith(start));

describe("the score (E01-REQ-26)", () => {
  it("sums the detection and the supports, and writes nothing", async () => {
    await complete();
    // A retired chapter is not counted
    await support("parti", "notes", [call(9999)]);
    await write("runs.json", {
      formatVersion: 1,
      runs: [{ start: "a", end: "a" }],
    });
    const before = await snapshot();

    expect(await run("mon-cours")).toBe(0);

    expect(logs).toEqual([
      "Tokens de sortie de « mon-cours »",
      "- Détection des chapitres : 300",
      "- Fiches : 2 000",
      "- Schémas : 2 000",
      "- QCM : 2 000",
      "- Cartes : 2 000",
      "Score sans les schémas : 6 300",
      "Score avec les schémas : 8 300",
      "Entrée, hors objectif : 100 tokens, 20 lus en cache, 10 écrits en cache.",
      "Objectif (42 000 au plus, sans les schémas) : atteint.",
      "OKR-1 : interface inchangée.",
    ]);
    expect(errors).toEqual([]);
    expect(await snapshot()).toEqual(before);
  });

  it("says when the objective is exceeded", async () => {
    await complete();
    await support("un", "quiz", [call(40_000)]);

    await run("mon-cours");

    expect(line("Objectif")).toMatch(/: dépassé\.$/);
  });

  it("counts the detection from the last full split", async () => {
    await complete();
    await write("course.status.json", splitStatus({ fullSplitStart: 1 }));

    await run("mon-cours");

    expect(line("- Détection")).toBe("- Détection des chapitres : 200");
    expect(line("Score sans")).toBe("Score sans les schémas : 6 200");
  });

  it.each(["absent", "invalid"])(
    "says that an %s course.status.json leaves the score incomplete",
    async (state) => {
      await complete();
      const path = join(root, "mon-cours", "course.status.json");
      if (state === "absent") await rm(path);
      else await writeFile(path, "{");

      expect(await run("mon-cours")).toBe(0);

      expect(line("- Détection")).toContain("illisible, score incomplet");
      expect(line("Objectif")).toContain(
        "non comparable (détection illisible)",
      );
    },
  );

  it("compares to the objective despite a diagram call without a count", async () => {
    await complete();
    await support("un", "diagrams", [call(0, { unknown: true })]);

    await run("mon-cours");

    expect(line("Objectif")).not.toContain("non comparable");
  });

  it("counts the calls of diagrams published in part", async () => {
    await complete();
    await support("un", "diagrams", [call(700)], "failed");

    await run("mon-cours");

    expect(line("- Schémas")).toBe("- Schémas : 1 700");
    expect(logs.join("\n")).not.toContain("perdu");
  });

  it("signals the calls without a count", async () => {
    await complete();
    await support("un", "notes", [call(0, { unknown: true }), call(500)]);

    await run("mon-cours");

    expect(line("Appels sans compte")).toBe(
      "Appels sans compte de tokens : 1. Le score est sous-estimé.",
    );
    expect(line("Objectif")).toContain("non comparable (appels sans compte)");
  });

  it("counts the chapters without each support", async () => {
    await write("course.json", course);
    await write("course.status.json", splitStatus());
    await support("un", "notes", [call(1000)]);
    // Never ready: counted, and still missing
    await write("deux/notes.status.json", status([call(70)], "failed"));
    // Ready without its file
    await write("un/quiz.status.json", status([call(5)]));

    await run("mon-cours");

    expect(line("- Fiches")).toBe(
      "- Fiches : 1 070 (chapitres sans ce support : 1)",
    );
    expect(line("- QCM")).toBe("- QCM : 5 (chapitres sans ce support : 2)");
    expect(line("- Cartes")).toBe(
      "- Cartes : 0 (chapitres sans ce support : 2)",
    );
    expect(line("Objectif")).toContain("non comparable (supports manquants)");
  });

  it("counts the current version of a failed update", async () => {
    await complete();
    await support("un", "notes", [call(300)], "failed", [call(800)]);

    await run("mon-cours");

    expect(line("- Fiches")).toBe(
      "- Fiches : 1 800 (échecs depuis la version actuelle, comptés avec la suivante : 300)",
    );
    expect(line("Objectif")).toMatch(/: atteint\.$/);
  });

  it("says when the count of the current version is lost", async () => {
    await complete();
    await support("un", "notes", [call(300)], "failed");

    await run("mon-cours");

    expect(line("- Fiches")).toContain("- Fiches : 1 000");
    expect(line("- Fiches")).toContain(
      "version actuelle perdu : 1 chapitre(s)",
    );
    expect(line("Objectif")).toContain("comptes perdus");
  });

  it("says when a status cannot be read", async () => {
    await complete();
    await write("un/cards.status.json", "{");

    expect(await run("mon-cours")).toBe(0);

    expect(line("- Cartes")).toContain("état illisible : 1 chapitre(s)");
    expect(line("Objectif")).toContain("illisibles");
  });

  it("does not compare a course with a split pending", async () => {
    await complete();
    await write(
      "course.status.json",
      splitStatus({ state: "failed", pendingDocuments: ["b.pptx"] }),
    );

    await run("mon-cours");

    expect(line("Objectif")).toContain("non comparable (découpage en attente)");
  });

  it.each<[string, string[]]>([
    ["no slug", []],
    ["two slugs", ["mon-cours", "autre"]],
    ["an option", ["mon-cours", "--all"]],
  ])("shows the usage on %s", async (_, args) => {
    expect(await run(...args)).toBe(1);

    expect(errors).toEqual(["Usage : npm run tokens -- <course-slug>"]);
    expect(logs).toEqual([]);
  });

  it.each(["unknown", "unsplit"])("refuses an %s course", async (state) => {
    if (state === "unsplit") {
      await write("course.status.json", splitStatus({ state: "failed" }));
    }
    const before = await snapshot();

    expect(await run("mon-cours")).toBe(1);

    expect(errors[0]).toContain("« mon-cours »");
    expect(await snapshot()).toEqual(before);
  });

  it("refuses an invalid course.json", async () => {
    await write("course.json", "{}");

    expect(await run("mon-cours")).toBe(1);

    expect(errors[0]).toMatch(/^course\.json illisible/);
  });
});

describe("the interface (E01-REQ-27)", () => {
  const same = { start: "a", end: "a" };

  it.each<[string, Parameters<typeof compareRuns>[0], string]>([
    ["equal fingerprints", [same, same], "unchanged"],
    ["a change during a run", [{ start: "a", end: "b" }], "changed"],
    ["a change between runs", [same, { start: "b", end: "b" }], "changed"],
    ["a change beside a gap", [{ start: "a" }, { start: "b" }], "changed"],
    ["no run", [], "unproven"],
    ["a run without end", [same, { start: "a" }], "unproven"],
    ["git unavailable", [{ start: null, end: null }], "unproven"],
  ])("reads %s", (_, runs, state) => {
    expect(compareRuns(runs).state).toBe(state);
  });

  it.each<[string, unknown, string]>([
    [
      "a change",
      { formatVersion: 1, runs: [{ start: "a", end: "b" }] },
      "OKR-1 : l'interface a changé pendant la génération de ce cours.",
    ],
    [
      "no record",
      undefined,
      "OKR-1 : non vérifiable (aucune exécution notée).",
    ],
    [
      "an unreadable record",
      "{",
      "OKR-1 : non vérifiable (runs.json illisible).",
    ],
  ])("prints %s", async (_, runs, expected) => {
    await complete();
    if (runs !== undefined) await write("runs.json", runs);

    await run("mon-cours");

    expect(line("OKR-1")).toBe(expected);
  });
});
