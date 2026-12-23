import { copyFile, mkdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import type { Chapter, Course } from "../../format/course.ts";
import { notesAnswerSchema } from "../../format/notes.ts";
import {
  type ClaudeCall,
  STATUS_FORMAT_VERSION,
  type SupportStatus,
  supportStatusSchema,
} from "../../format/status.ts";
import { notesFor, type StudentNotes } from "../checks/notes.ts";
import type { Config } from "../config.ts";
import type { ClaudeClient, ClaudeError } from "../ports.ts";
import { readJson, writeJson } from "./files.ts";
import type { PreparedDocument } from "./prepare.ts";
import { reviewNotes } from "./review.ts";

export type NotesInput = {
  /** The frozen split, only read. */
  course: Course;
  /** `work/<course-slug>`. */
  workDir: string;
  /** `content/<course-slug>`. */
  contentDir: string;
  documents: PreparedDocument[];
  studentNotes: StudentNotes[];
  claude: ClaudeClient;
  config: Config;
  log: (message: string) => void;
};

type NotesError = {
  code:
    | ClaudeError["code"]
    | "invalid-state"
    | "preparation-failed"
    | "refused-notes"
    | "write-failed";
  message: string;
};

type Failed = { ok: false; error: NotesError };
type Outcome = { ok: true } | Failed;

const promptFile = (name: string) =>
  readFile(new URL(`../../../prompts/${name}.md`, import.meta.url), "utf8");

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
async function prepareRequest(chapter: Chapter, input: NotesInput) {
  const { course, config } = input;
  // The only folder Claude can read: the images of this chapter
  const cwd = join(input.workDir, "chapters", chapter.id);
  await rm(cwd, { recursive: true, force: true });
  await mkdir(cwd, { recursive: true });
  const slides = slidesOf(chapter, input);
  const images = slides.map(({ position }) => `slide-${position}.png`);
  for (const [index, slide] of slides.entries()) {
    await copyFile(
      join(input.workDir, slide.image),
      join(cwd, images[index] as string),
    );
  }

  const studentNotes = notesFor(chapter, course, input.studentNotes);
  const writing = await promptFile("notes");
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
    prompts: {
      notes: writing,
      review: await promptFile("review"),
      // A repair follows the writing rules
      repair: `${writing}\n${await promptFile("repair")}`,
    },
    limits: {
      // Each image read may cost a turn
      maxTurns: config.claude.maxTurns + slides.length,
      timeoutMs: config.claude.timeoutMinutes * 60_000,
    },
  };
}

/** Writes the notes of one chapter and the state of this attempt. */
async function writeChapter(
  chapter: Chapter,
  input: NotesInput,
): Promise<{ ok: true; removals: number } | Failed> {
  const folder = join(input.contentDir, chapter.id);
  const statusPath = join(folder, "notes.status.json");
  const previous = await readJson(statusPath, supportStatusSchema);
  // Left as it is: overwriting it would lose the tokens already counted
  if (!previous.ok) {
    return {
      ok: false,
      error: {
        code: "invalid-state",
        message: `notes.status.json illisible : ${previous.error.message}`,
      },
    };
  }
  const calls =
    previous.value?.state === "failed" ? [...previous.value.calls] : [];
  let removals: number | undefined;
  const writeStatus = (state: SupportStatus["state"], reason?: string) =>
    writeJson(statusPath, {
      formatVersion: STATUS_FORMAT_VERSION,
      state,
      ...(reason !== undefined && { reason }),
      ...(removals !== undefined && { removals }),
      calls,
    } satisfies SupportStatus);
  const fail = async (
    code: NotesError["code"],
    message: string,
  ): Promise<Failed> => {
    await writeStatus("failed", message);
    return { ok: false, error: { code, message } };
  };

  // Written at once: a run stopped before the end keeps the tokens it spent
  const record = async (call: ClaudeCall) => {
    calls.push(call);
    await writeStatus("failed", "Génération interrompue.");
  };

  let prepared: Awaited<ReturnType<typeof prepareRequest>>;
  try {
    prepared = await prepareRequest(chapter, input);
  } catch (error) {
    return fail(
      "preparation-failed",
      `Préparation de la fiche impossible : ${String(error)}`,
    );
  }
  const { cwd, sources, material, prompts, limits } = prepared;
  const result = await input.claude.ask({
    step: "notes",
    support: "notes",
    cwd,
    systemPrompt: prompts.notes,
    input: JSON.stringify(material),
    schema: notesAnswerSchema,
    settings: { ...input.config.steps.notes, ...limits },
  });
  await record(result.call);
  if (!result.ok) return fail(result.error.code, result.error.message);

  const reviewed = await reviewNotes(result.value, {
    claude: input.claude,
    config: input.config,
    cwd,
    sources,
    material,
    prompts,
    limits,
    onCall: record,
    log: input.log,
  });
  if (!reviewed.ok) return fail(reviewed.error.code, reviewed.error.message);
  removals = reviewed.removals;
  const { notes } = reviewed;
  if (!notes) {
    return fail(
      "refused-notes",
      `Fiche vide : ${removals} élément(s) retiré(s), encore en défaut après ${input.config.maxRepairs} réparation(s). ${reviewed.defects.join(" ")}`,
    );
  }

  try {
    await writeJson(join(folder, "notes.json"), notes);
  } catch (error) {
    return fail(
      "write-failed",
      `Écriture de notes.json impossible : ${String(error)}`,
    );
  }
  await writeStatus("ready");
  return { ok: true, removals };
}

/**
 * Writes the notes of every chapter that has slides, one at a time, and stops
 * at the first failure.
 */
export async function writeNotes(input: NotesInput): Promise<Outcome> {
  const { course, log } = input;
  for (const chapter of course.chapters) {
    if (chapter.slides.length === 0) continue;
    log(`Fiche : Claude rédige « ${chapter.title} » [${chapter.id}]…`);
    const written = await writeChapter(chapter, input);
    if (!written.ok) {
      const { code, message } = written.error;
      return {
        ok: false,
        error: { code, message: `[${chapter.id}] ${message}` },
      };
    }
    const removed =
      written.removals > 0 ? ` (${written.removals} élément(s) retiré(s))` : "";
    log(
      `Fiche écrite : content/${course.slug}/${chapter.id}/notes.json${removed}`,
    );
  }
  return { ok: true };
}
