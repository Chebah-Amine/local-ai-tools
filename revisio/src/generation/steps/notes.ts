import { copyFile, mkdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import type { Chapter, Course } from "../../format/course.ts";
import {
  type Notes,
  notesAnswerSchema,
  notesSchema,
} from "../../format/notes.ts";
import { notesFingerprint } from "../checks/fingerprint.ts";
import { notesFor, type StudentNotes } from "../checks/notes.ts";
import type { Config } from "../config.ts";
import type { ClaudeClient, ClaudeError } from "../ports.ts";
import { readJson, writeJson } from "./files.ts";
import type { PreparedDocument } from "./prepare.ts";
import { reviewNotes } from "./review.ts";
import {
  attempt,
  type Done,
  type Failed,
  runQueue,
  type StatusKeeper,
  type Tally,
} from "./support.ts";
import { askAndRecord } from "./verify.ts";

export type NotesInput = {
  /** The frozen split, only read. */
  course: Course;
  /** `work/<course-slug>`. */
  workDir: string;
  /** `content/<course-slug>`. */
  contentDir: string;
  documents: PreparedDocument[];
  studentNotes: StudentNotes[];
  /** Only this chapter, when given. */
  chapter?: string | undefined;
  /** Writes again the notes that are up to date. */
  force: boolean;
  claude: ClaudeClient;
  config: Config;
  log: (message: string) => void;
  logError: (message: string) => void;
};

type NotesErrorCode =
  ClaudeError["code"] | "preparation-failed" | "refused-notes" | "write-failed";

type Prompts = { notes: string; review: string; repair: string };

const promptFile = (name: string) =>
  readFile(new URL(`../../../prompts/${name}.md`, import.meta.url), "utf8");

async function readPrompts(): Promise<Prompts> {
  const notes = await promptFile("notes");
  return {
    notes,
    review: await promptFile("review"),
    // A repair follows the writing rules
    repair: `${notes}\n${await promptFile("repair")}`,
  };
}

/** The slides of a chapter, in order, with their identifiers. */
function slidesOf(chapter: Chapter, { course, documents }: NotesInput) {
  const prepared = documents.find((item) => item.file === chapter.document);
  const frozen = course.documents.find(
    (item) => item.file === chapter.document,
  );
  return (frozen?.slides ?? [])
    .filter(({ id }) => chapter.slides.includes(id))
    .sort((a, b) => a.position - b.position)
    .map(({ id, position }) => {
      const slide = prepared?.slides[position - 1];
      if (!slide) throw new Error(`no prepared slide ${position} for ${id}`);
      return { ...slide, id, position };
    });
}

/**
 * Copies the images of a chapter in its folder and gathers what its calls to
 * Claude share.
 */
async function prepareRequest(
  chapter: Chapter,
  slides: ReturnType<typeof slidesOf>,
  studentNotes: StudentNotes[],
  input: NotesInput,
) {
  const { course, config } = input;
  // The only folder Claude can read: the images of this chapter
  const cwd = join(input.workDir, "chapters", chapter.id);
  await rm(cwd, { recursive: true, force: true });
  await mkdir(cwd, { recursive: true });
  const images = slides.map(({ position }) => `slide-${position}.png`);
  for (const [index, slide] of slides.entries()) {
    await copyFile(
      join(input.workDir, slide.image),
      join(cwd, images[index] as string),
    );
  }

  return {
    cwd,
    sources: { document: chapter.document, slides, studentNotes },
    material: {
      language: course.language,
      chapter: { title: chapter.title, document: chapter.document },
      slides: slides.map(({ position, title, text, notes }, index) => ({
        position,
        image: images[index],
        title,
        text,
        notes,
      })),
      studentNotes,
    },
    limits: {
      // Each image read may cost a turn
      maxTurns: config.claude.maxTurns + slides.length,
      timeoutMs: config.claude.timeoutMinutes * 60_000,
    },
  };
}

/** Sources name their document: a renamed one is renamed in kept notes. */
async function followRename(notes: Notes, document: string, folder: string) {
  let renamed = false;
  for (const element of notes.sections.flatMap((item) => item.elements)) {
    for (const source of "sources" in element ? element.sources : []) {
      // A student-notes source names its own file, not the course document
      if (source.location === "student-notes") continue;
      if (source.document === document) continue;
      source.document = document;
      renamed = true;
    }
  }
  if (renamed) await writeJson(join(folder, "notes.json"), notes);
}

/**
 * Writes the notes of one chapter, unless the notes there were written from the
 * same inputs.
 */
async function writeChapter(
  chapter: Chapter,
  folder: string,
  status: StatusKeeper,
  prompts: Prompts,
  input: NotesInput,
): Promise<Done | Failed<NotesErrorCode>> {
  const slides = slidesOf(chapter, input);
  const studentNotes = notesFor(chapter, input.course, input.studentNotes);
  status.fingerprint = notesFingerprint({
    slides: slides.map((slide) => slide.fingerprint),
    studentNotes,
    language: input.course.language,
    prompts,
  });
  if (
    !input.force &&
    status.last?.state === "ready" &&
    status.last.fingerprint === status.fingerprint
  ) {
    const current = await readJson(join(folder, "notes.json"), notesSchema);
    if (current.ok && current.value) {
      await followRename(current.value, chapter.document, folder);
      return {
        ok: true,
        outcome: "up-to-date",
        log: `Fiche déjà à jour : [${chapter.id}]`,
      };
    }
  }

  input.log(`Fiche : Claude rédige « ${chapter.title} » [${chapter.id}]…`);
  let prepared: Awaited<ReturnType<typeof prepareRequest>>;
  try {
    prepared = await prepareRequest(chapter, slides, studentNotes, input);
  } catch (error) {
    return status.fail(
      "preparation-failed",
      `Préparation de la fiche impossible : ${String(error)}`,
    );
  }
  const { cwd, sources, material, limits } = prepared;
  const call = { claude: input.claude, onCall: status.record };
  const result = await askAndRecord(call, {
    step: "notes",
    support: "notes",
    cwd,
    systemPrompt: prompts.notes,
    input: JSON.stringify(material),
    schema: notesAnswerSchema,
    settings: { ...input.config.steps.notes, ...limits },
  });
  if (!result.ok) return status.fail(result.error.code, result.error.message);

  const reviewed = await reviewNotes(result.value, {
    claude: input.claude,
    config: input.config,
    cwd,
    sources,
    material,
    prompts,
    limits,
    onCall: status.record,
    // Chapters run side by side: each line says which one it is about
    log: (message) => input.log(`[${chapter.id}] ${message}`),
  });
  if (!reviewed.ok)
    return status.fail(reviewed.error.code, reviewed.error.message);
  const { removals } = reviewed;
  status.removals = removals;
  const { notes } = reviewed;
  if (!notes) {
    return status.fail(
      "refused-notes",
      `Fiche vide : ${removals} élément(s) retiré(s), encore en défaut après ${input.config.maxRepairs} réparation(s). ${reviewed.defects.join(" ")}`,
    );
  }

  try {
    await writeJson(join(folder, "notes.json"), notes);
  } catch (error) {
    return status.fail(
      "write-failed",
      `Écriture de notes.json impossible : ${String(error)}`,
    );
  }
  await status.write("ready");
  const removed = removals > 0 ? ` (${removals} élément(s) retiré(s))` : "";
  return {
    ok: true,
    outcome: "written",
    log: `Fiche écrite : content/${input.course.slug}/${chapter.id}/notes.json${removed}`,
  };
}

/**
 * Writes the notes of the chapters that have slides, a few at a time. A failed
 * chapter does not stop the others, unless Claude is unavailable.
 */
export async function writeNotes(input: NotesInput): Promise<Tally> {
  const prompts = await readPrompts();
  return runQueue(input, (chapter) => {
    const folder = join(input.contentDir, chapter.id);
    return attempt(folder, "notes", (status) =>
      writeChapter(chapter, folder, status, prompts, input),
    );
  });
}
