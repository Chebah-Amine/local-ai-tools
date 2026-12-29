import { join } from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";
import { courseSchema } from "../../format/course.ts";
import { diagramsSchema, notesHash } from "../../format/diagrams.ts";
import { notesSchema } from "../../format/notes.ts";
import { quizSchema } from "../../format/quiz.ts";
import {
  courseStatusSchema,
  runsSchema,
  supportStatusSchema,
} from "../../format/status.ts";
import { SUPPORTS, type Support } from "../../format/supports.ts";
import {
  compareRuns,
  computeScore,
  type InterfaceProof,
  type Score,
  type SupportState,
} from "../checks/score.ts";
import { slugify } from "../slug.ts";
import { readJson } from "./files.ts";

export type TokensContext = {
  contentDir: string;
  log: (message: string) => void;
  logError: (message: string) => void;
};

/** Supports that have no format yet only need to be readable JSON. */
const supportSchemas: Partial<Record<Support, z.ZodType>> = {
  notes: notesSchema,
  diagrams: diagramsSchema,
  quiz: quizSchema,
};

async function readSupport(
  folder: string,
  support: Support,
): Promise<SupportState> {
  const status = await readJson(
    join(folder, `${support}.status.json`),
    supportStatusSchema,
  );
  const file = await readJson(
    join(folder, `${support}.json`),
    supportSchemas[support] ?? z.unknown(),
  );
  const quiz =
    support === "quiz" && file.ok
      ? quizSchema.safeParse(file.value).data
      : undefined;
  // A quiz written from older notes is not shown to the student: it is missing
  const stale = quiz !== undefined && !(await writtenFrom(folder, quiz.notes));
  return {
    status: status.ok ? status.value : "invalid",
    hasFile: file.ok && file.value !== undefined && !stale,
    questions: stale ? undefined : quiz?.questions.length,
  };
}

/** Whether `hash` is the one of the notes the chapter holds. */
async function writtenFrom(folder: string, hash: string): Promise<boolean> {
  const notes = await readJson(join(folder, "notes.json"), notesSchema);
  return notes.ok && !!notes.value && (await notesHash(notes.value)) === hash;
}

async function readChapter(folder: string) {
  const states = await Promise.all(
    SUPPORTS.map(async (support) => [
      support,
      await readSupport(folder, support),
    ]),
  );
  return Object.fromEntries(states) as Record<Support, SupportState>;
}

const LABELS: Record<Support, string> = {
  notes: "Fiches",
  diagrams: "Schémas",
  quiz: "QCM",
  cards: "Cartes",
};

const format = new Intl.NumberFormat("fr-FR");
/** Questions of the test course in the reference (AD-10). */
const REFERENCE_QUESTIONS = 74;
/** Plain spaces between thousands: every terminal shows them. */
const number = (value: number) => format.format(value).replace(/\s/g, " ");

function supportLine(support: Support, score: Score): string {
  const { output, missing, lost, unreadable, pending } =
    score.supports[support];
  const notes = [
    missing > 0 && `chapitres sans ce support : ${missing}`,
    lost > 0 && `compte de la version actuelle perdu : ${lost} chapitre(s)`,
    unreadable > 0 && `état illisible : ${unreadable} chapitre(s)`,
    pending > 0 &&
      `échecs depuis la version actuelle, comptés avec la suivante : ${number(pending)}`,
  ].filter(Boolean);
  const detail = notes.length > 0 ? ` (${notes.join(" ; ")})` : "";
  return `- ${LABELS[support]} : ${number(output)}${detail}`;
}

function objectiveLine({ blockers, chapters, tiers, reached }: Score): string {
  const thresholds = tiers
    .map(({ name, tokens }) => `${name} ${number(tokens)}`)
    .join(", ");
  const objective = `Objectif pour ${chapters} chapitre(s), ${thresholds} :`;
  if (blockers.length > 0) {
    return `${objective} sans verdict (${blockers.join(", ")}).`;
  }
  return `${objective} ${reached ?? "dépassé"}.`;
}

function interfaceLine(proof: InterfaceProof): string {
  if (proof.state === "unchanged") return "OKR-1 : interface inchangée.";
  if (proof.state === "changed") {
    return "OKR-1 : l'interface a changé pendant la génération de ce cours.";
  }
  return `OKR-1 : non vérifiable (${proof.reason}).`;
}

function report(slug: string, score: Score, proof: InterfaceProof): string[] {
  const detection =
    score.detection === undefined
      ? "course.status.json illisible, compte incomplet"
      : number(score.detection);
  const { scored, apart } = score.unknownCalls;
  return [
    `Tokens de sortie de « ${slug} »`,
    supportLine("quiz", score),
    `  questions : ${number(score.questions)} (référence ${REFERENCE_QUESTIONS})`,
    supportLine("cards", score),
    `Score (QCM et cartes) : ${number(score.total)}`,
    ...(scored > 0
      ? [`Appels sans compte de tokens : ${scored}. Le score est sous-estimé.`]
      : []),
    objectiveLine(score),
    "Hors score :",
    `- Détection des chapitres : ${detection}`,
    supportLine("notes", score),
    supportLine("diagrams", score),
    ...(apart > 0
      ? [
          `- Appels sans compte de tokens : ${apart}. Les comptes hors score sont sous-estimés.`,
        ]
      : []),
    `- Entrée : ${number(score.input)} tokens, ${number(score.cacheRead)} lus en cache, ${number(score.cacheCreation)} écrits en cache.`,
    interfaceLine(proof),
  ];
}

const USAGE = "Usage : npm run tokens -- <course-slug>";

function readSlug(args: string[]): string | undefined {
  try {
    const { positionals } = parseArgs({ args, allowPositionals: true });
    const [argument, ...extra] = positionals;
    return extra.length === 0
      ? slugify(argument ?? "") || undefined
      : undefined;
  } catch {
    return undefined;
  }
}

/** The `tokens` command: only reads `content/`. Returns its exit code. */
export async function tokens(
  args: string[],
  { contentDir, log, logError }: TokensContext,
): Promise<number> {
  const slug = readSlug(args);
  if (!slug) {
    logError(USAGE);
    return 1;
  }
  try {
    const folder = join(contentDir, slug);
    const course = await readJson(join(folder, "course.json"), courseSchema);
    if (!course.ok) {
      logError(`course.json illisible : ${course.error.message}`);
      return 1;
    }
    if (!course.value) {
      logError(`Cours inconnu ou pas encore découpé : « ${slug} ».`);
      return 1;
    }
    const split = await readJson(
      join(folder, "course.status.json"),
      courseStatusSchema,
    );
    const chapters = await Promise.all(
      course.value.chapters
        .filter((chapter) => chapter.slides.length > 0)
        .map((chapter) => readChapter(join(folder, chapter.id))),
    );
    const runs = await readJson(join(folder, "runs.json"), runsSchema);
    const proof: InterfaceProof = runs.ok
      ? compareRuns(runs.value?.runs ?? [])
      : { state: "unproven", reason: "runs.json illisible" };
    const score = computeScore(split.ok ? split.value : undefined, chapters);
    for (const line of report(slug, score, proof)) log(line);
    return 0;
  } catch (error) {
    logError(`Lecture de content/ impossible : ${String(error)}`);
    return 1;
  }
}
