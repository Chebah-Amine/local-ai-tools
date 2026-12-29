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
import { notesHash } from "../../src/format/diagrams.ts";
import { notesSchema } from "../../src/format/notes.ts";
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
          nature: "course",
          block: { kind: "paragraph", text: "Un stock" },
          sources: [{ document: "a.pptx", location: "slide", slide: "s1" }],
        },
      ],
    },
  ],
};

/** A ready sheet that no quiz nor cards can come from. */
const complementNotes = {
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

const quiz = {
  formatVersion: 1,
  notes: await notesHash(notesSchema.parse(notes)),
  questions: [1, 2].map((n) => ({
    id: `q${n}`,
    statement: "Question ?",
    choices: ["Un", "Deux", "Trois", "Quatre"],
    answer: 0,
    explanation: "Explication.",
    elements: ["e1"],
  })),
};

const cards = {
  formatVersion: 1,
  notes: quiz.notes,
  cards: [1, 2, 3].map((n) => ({
    id: `c${n}`,
    front: `Terme ${n} ?`,
    back: "Réponse.",
    elements: ["e1"],
  })),
};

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
  const files: Record<string, object> = { notes, diagrams, quiz, cards };
  await write(`${chapter}/${name}.json`, files[name] ?? {});
  // A quiz or cards count only beside the notes they were written from
  if (name === "quiz" || name === "cards") {
    await write(`${chapter}/notes.json`, notes);
  }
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
  it("counts a quiz written from older notes as missing (E03-REQ-04)", async () => {
    await complete();
    await write("un/quiz.json", { ...quiz, notes: "older" });

    expect(await run("mon-cours")).toBe(0);

    expect(line("- QCM")).toBe("- QCM : 2 000 (chapitres sans ce support : 1)");
    expect(logs).toContain("  questions : 2 (référence 74)");
    expect(line("Objectif")).toContain("sans verdict (supports manquants)");
  });

  it("counts cards written from older notes as missing (E04-REQ-20)", async () => {
    await complete();
    await write("un/cards.json", { ...cards, notes: "older" });

    expect(await run("mon-cours")).toBe(0);

    expect(line("- Cartes")).toBe(
      "- Cartes : 2 000 (chapitres sans ce support : 1)",
    );
    expect(line("  cartes")).toBe("  cartes : 3 (référence 142)");
    expect(line("Objectif")).toContain("sans verdict (supports manquants)");
  });

  it("counts an unreadable cards file as missing (E04-REQ-20)", async () => {
    await complete();
    await write("un/cards.json", "{");

    expect(await run("mon-cours")).toBe(0);

    expect(line("- Cartes")).toContain("chapitres sans ce support : 1");
    expect(line("  cartes")).toBe("  cartes : 3 (référence 142)");
  });

  it("expects no quiz nor cards from complements only (E04-REQ-21)", async () => {
    await complete();
    for (const name of ["quiz", "cards"]) {
      await rm(join(root, "mon-cours", "deux", `${name}.json`));
      await rm(join(root, "mon-cours", "deux", `${name}.status.json`));
    }
    await write("deux/notes.json", complementNotes);
    // Tokens spent on it before are still counted
    await write("deux/quiz.status.json", status([call(70)], "failed"));

    expect(await run("mon-cours")).toBe(0);

    expect(line("- QCM")).toBe("- QCM : 1 070");
    expect(line("- Cartes")).toBe("- Cartes : 1 000");
    expect(line("Objectif")).toBe(
      "Objectif pour 1 chapitre(s), Passable 9 875, Bon 8 500, Excellent 7 000 : Excellent.",
    );
  });

  it("gives no verdict when no chapter has anything to ask (E04-REQ-21)", async () => {
    await complete();
    for (const chapter of ["un", "deux"]) {
      await write(`${chapter}/notes.json`, complementNotes);
    }

    expect(await run("mon-cours")).toBe(0);

    expect(line("Objectif")).toContain("sans verdict (aucun chapitre");
  });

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
      "- QCM : 2 000",
      "  questions : 4 (référence 74)",
      "- Cartes : 2 000",
      "  cartes : 6 (référence 142)",
      "Score (QCM et cartes) : 4 000",
      "Objectif pour 2 chapitre(s), Passable 19 750, Bon 17 000, Excellent 14 000 : Excellent.",
      "Hors score :",
      "- Détection des chapitres : 300",
      "- Fiches : 2 000",
      "- Schémas : 2 000",
      "- Entrée : 100 tokens, 20 lus en cache, 10 écrits en cache.",
      "OKR-1 : interface inchangée.",
    ]);
    expect(errors).toEqual([]);
    expect(await snapshot()).toEqual(before);
  });

  /** `count` chapters, whose quiz and cards output `total` in all. */
  async function scored(count: number, total: number) {
    const ids = Array.from({ length: count }, (_, index) => `c${index + 1}`);
    await write("course.json", {
      ...course,
      chapters: ids.map((id) => ({ ...course.chapters[0], id, title: id })),
    });
    await write("course.status.json", splitStatus());
    for (const [index, id] of ids.entries()) {
      await support(id, "quiz", [call(index === 0 ? total : 0)]);
      await support(id, "cards", [call(0)]);
    }
  }

  it.each<[number, number, string]>([
    [4, 28_000, "Excellent"],
    [4, 28_001, "Bon"],
    [4, 34_000, "Bon"],
    [4, 34_001, "Passable"],
    [4, 39_500, "Passable"],
    [4, 39_501, "dépassé"],
    [2, 14_000, "Excellent"],
    [2, 17_000, "Bon"],
    [2, 19_750, "Passable"],
    [2, 19_751, "dépassé"],
  ])(
    "names the tier of %i chapters at %i tokens (E03-REQ-02)",
    async (count, total, tier) => {
      await scored(count, total);

      await run("mon-cours");

      const thresholds =
        count === 4
          ? "Passable 39 500, Bon 34 000, Excellent 28 000"
          : "Passable 19 750, Bon 17 000, Excellent 14 000";
      expect(line("Objectif")).toBe(
        `Objectif pour ${count} chapitre(s), ${thresholds} : ${tier}.`,
      );
    },
  );

  it("gives no verdict without cards, sheets or not (E03-REQ-04)", async () => {
    await complete();
    await rm(join(root, "mon-cours", "un", "cards.status.json"));
    await rm(join(root, "mon-cours", "un", "cards.json"));

    expect(await run("mon-cours")).toBe(0);

    expect(line("Objectif")).toContain("sans verdict (supports manquants)");
  });

  it.each(["notes", "diagrams"])(
    "gives a verdict without %s (E03-REQ-03)",
    async (name) => {
      await complete();
      await rm(join(root, "mon-cours", "un", `${name}.status.json`));

      await run("mon-cours");

      expect(line("Objectif")).toMatch(/: Excellent\.$/);
    },
  );

  it.each(["quiz", "cards"])(
    "gives no verdict on an unknown %s call (E03-REQ-04)",
    async (name) => {
      await complete();
      await support("un", name, [call(0, { unknown: true })]);

      expect(await run("mon-cours")).toBe(0);

      expect(line("Objectif")).toContain("sans verdict (appels sans compte)");
    },
  );

  it.each(["notes", "diagrams"])(
    "gives a verdict despite an unknown %s call (E03-REQ-04)",
    async (name) => {
      await complete();
      await support("un", name, [call(0, { unknown: true })]);

      expect(await run("mon-cours")).toBe(0);

      expect(line("Objectif")).toMatch(/: Excellent\.$/);
      expect(line("- Appels sans compte")).toBe(
        "- Appels sans compte de tokens : 1. Les comptes hors score sont sous-estimés.",
      );
      expect(line("Appels sans compte")).toBeUndefined();
    },
  );

  it("counts the questions of the readable quizzes (E03-REQ-22)", async () => {
    await complete();
    await write("un/quiz.json", "{");

    expect(await run("mon-cours")).toBe(0);

    expect(line("  questions")).toBe("  questions : 2 (référence 74)");
    expect(line("- QCM")).toBe("- QCM : 2 000 (chapitres sans ce support : 1)");
  });

  it("counts the detection from the last full split", async () => {
    await complete();
    await write("course.status.json", splitStatus({ fullSplitStart: 1 }));

    await run("mon-cours");

    expect(line("- Détection")).toBe("- Détection des chapitres : 200");
    expect(line("Score")).toBe("Score (QCM et cartes) : 4 000");
  });

  it.each(["absent", "invalid"])(
    "says that an %s course.status.json leaves the score incomplete",
    async (state) => {
      await complete();
      const path = join(root, "mon-cours", "course.status.json");
      if (state === "absent") await rm(path);
      else await writeFile(path, "{");

      expect(await run("mon-cours")).toBe(0);

      expect(line("- Détection")).toContain("illisible, compte incomplet");
      expect(line("Objectif")).toContain("sans verdict (détection illisible)");
    },
  );

  it("counts the calls of diagrams published in part", async () => {
    await complete();
    await support("un", "diagrams", [call(700)], "failed");

    await run("mon-cours");

    expect(line("- Schémas")).toBe("- Schémas : 1 700");
    expect(logs.join("\n")).not.toContain("perdu");
  });

  it("signals the calls without a count", async () => {
    await complete();
    await support("un", "cards", [call(0, { unknown: true }), call(500)]);

    await run("mon-cours");

    expect(line("Appels sans compte")).toBe(
      "Appels sans compte de tokens : 1. Le score est sous-estimé.",
    );
    expect(line("Objectif")).toContain("sans verdict (appels sans compte)");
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
    expect(line("Objectif")).toContain("sans verdict (supports manquants)");
  });

  it("counts the current version of a failed update", async () => {
    await complete();
    await support("un", "quiz", [call(300)], "failed", [call(800)]);

    await run("mon-cours");

    expect(line("- QCM")).toBe(
      "- QCM : 1 800 (échecs depuis la version actuelle, comptés avec la suivante : 300)",
    );
    expect(line("Objectif")).toMatch(/: Excellent\.$/);
  });

  it("says when the count of the current version is lost", async () => {
    await complete();
    await support("un", "quiz", [call(300)], "failed");

    await run("mon-cours");

    expect(line("- QCM")).toContain("- QCM : 1 000");
    expect(line("- QCM")).toContain("version actuelle perdu : 1 chapitre(s)");
    expect(line("Objectif")).toContain("sans verdict (comptes perdus");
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

    expect(line("Objectif")).toContain("sans verdict (découpage en attente)");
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
