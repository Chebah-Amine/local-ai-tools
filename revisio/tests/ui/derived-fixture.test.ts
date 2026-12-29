import { copyFile, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, expect, it } from "vitest";
import { courseSchema } from "../../src/format/course.ts";
import { writeCards } from "../../src/generation/steps/cards.ts";
import { writeQuizzes } from "../../src/generation/steps/quiz.ts";
import { fakeClaude, testConfig } from "../fixtures/claude.ts";

const fixtures = fileURLToPath(
  new URL("../../e2e/fixtures/courses/systemes/", import.meta.url),
);
const fixture = async (file: string) =>
  JSON.parse(await readFile(join(fixtures, file), "utf8"));

/** What the fake Claude writes about the introduction of the synthetic course. */
const questions = [
  {
    statement: "Par quoi un système relie-t-il ses éléments ?",
    choices: [
      "Par des `flux`",
      "Par des couleurs",
      "Par des dates",
      "Par des titres",
    ],
    answer: 0,
    explanation: "Un système est un ensemble d'éléments reliés par des flux.",
    elements: ["e1", "e4"],
  },
  {
    statement: "Qu'est-ce qu'un stock ?",
    choices: [
      "Une quantité accumulée",
      "Un débit instantané",
      "Un délai de réaction",
      "Un lien de cause",
    ],
    answer: 0,
    explanation: "Un stock accumule ce que les flux lui apportent.",
    elements: ["e3", "e2"],
  },
  {
    statement: "Comment un stock change-t-il ?",
    choices: [
      "Progressivement, par ses flux",
      "Instantanément",
      "Jamais",
      "Seulement à la fin",
    ],
    answer: 0,
    explanation: "Un stock ne change que par ses flux, ce qui prend du temps.",
    elements: ["e8"],
  },
];

/** And its cards. */
const cards = [
  {
    front: "Système",
    back: "Des éléments reliés par des `flux`.",
    elements: ["e1", "e4"],
  },
  { front: "Stock", back: "Une quantité accumulée.", elements: ["e3", "e2"] },
  {
    front: "Comment un stock change-t-il ?",
    back: "Progressivement, par ses flux.",
    elements: ["e8"],
  },
];

let root: string;

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

it.each([
  ["quiz", writeQuizzes, { questions }],
  ["cards", writeCards, { cards }],
])(
  "writes the %s of the synthetic course as the interface gets it",
  async (support, write, answer) => {
    root = await mkdtemp(join(tmpdir(), "revisio-fixture-"));
    const contentDir = join(root, "content");
    await mkdir(join(contentDir, "introduction"), { recursive: true });
    for (const file of ["notes.json", "notes.status.json"]) {
      await copyFile(
        join(fixtures, "introduction", file),
        join(contentDir, "introduction", file),
      );
    }

    const tally = await write({
      course: courseSchema.parse(await fixture("course.json")),
      chapter: "introduction",
      workDir: join(root, "work"),
      contentDir,
      documents: [],
      studentNotes: [],
      force: false,
      claude: fakeClaude({ value: answer }),
      config: testConfig,
      log: () => {},
      logError: () => {},
    });

    expect(tally).toMatchObject({ written: 1, failed: 0 });
    const written = await readFile(
      join(contentDir, "introduction", `${support}.json`),
      "utf8",
    );
    expect(JSON.parse(written)).toEqual(
      await fixture(`introduction/${support}.json`),
    );
  },
);
