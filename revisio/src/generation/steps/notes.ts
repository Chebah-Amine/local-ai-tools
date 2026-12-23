import { copyFile, mkdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import type { Chapter, Course } from "../../format/course.ts";
import {
  type Notes,
  notesAnswerSchema,
  notesSchema,
} from "../../format/notes.ts";
import {
  type ClaudeCall,
  STATUS_FORMAT_VERSION,
  type SupportStatus,
  supportStatusSchema,
} from "../../format/status.ts";
import { notesFingerprint } from "../checks/fingerprint.ts";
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
  /** Only this chapter, when given. */
  chapter?: string | undefined;
  /** Writes again the notes that are up to date. */
  force: boolean;
  claude: ClaudeClient;
  config: Config;
  log: (message: string) => void;
  logError: (message: string) => void;
};

export type NotesTally = {
  written: number;
  skipped: number;
  failed: number;
  /** Claude became unavailable: the chapters left were not started. */
  interrupted: boolean;
};

type NotesError = {
  code:
    | ClaudeError["code"]
    | "invalid-state"
    | "preparation-failed"
    | "refused-notes"
    | "unexpected"
    | "write-failed";
  message: string;
};

type Failed = { ok: false; error: NotesError };
type Written =
  { ok: true; skipped: true } | { ok: true; skipped: false; removals: number };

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
 * Writes the notes of one chapter and the state of this attempt, unless the
 * notes there were written from the same inputs.
 */
async function writeChapter(
  chapter: Chapter,
  prompts: Prompts,
  input: NotesInput,
): Promise<Written | Failed> {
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
  const last = previous.value;
  const calls = last?.state === "failed" ? [...last.calls] : [];
  // What the version still on disk cost, for the token score
  const readyCalls = last?.state === "ready" ? last.calls : last?.readyCalls;
  let removals: number | undefined;
  let fingerprint: string | undefined;
  const writeStatus = (state: SupportStatus["state"], reason?: string) =>
    writeJson(statusPath, {
      formatVersion: STATUS_FORMAT_VERSION,
      state,
      ...(reason !== undefined && { reason }),
      ...(removals !== undefined && { removals }),
      ...(fingerprint !== undefined && { fingerprint }),
      calls,
      ...(state === "failed" && readyCalls !== undefined && { readyCalls }),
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

  const generateNotes = async (): Promise<Written | Failed> => {
    const slides = slidesOf(chapter, input);
    const studentNotes = notesFor(chapter, input.course, input.studentNotes);
    fingerprint = notesFingerprint({
      slides: slides.map((slide) => slide.fingerprint),
      studentNotes,
      language: input.course.language,
      prompts,
    });
    if (
      !input.force &&
      previous.value?.state === "ready" &&
      previous.value.fingerprint === fingerprint
    ) {
      const current = await readJson(join(folder, "notes.json"), notesSchema);
      if (current.ok && current.value) {
        await followRename(current.value, chapter.document, folder);
        return { ok: true, skipped: true };
      }
    }

    input.log(`Fiche : Claude rédige « ${chapter.title} » [${chapter.id}]…`);
    let prepared: Awaited<ReturnType<typeof prepareRequest>>;
    try {
      prepared = await prepareRequest(chapter, slides, studentNotes, input);
    } catch (error) {
      return fail(
        "preparation-failed",
        `Préparation de la fiche impossible : ${String(error)}`,
      );
    }
    const { cwd, sources, material, limits } = prepared;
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
      // Chapters run side by side: each line says which one it is about
      log: (message) => input.log(`[${chapter.id}] ${message}`),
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
    return { ok: true, skipped: false, removals };
  };

  try {
    return await generateNotes();
  } catch (error) {
    // The support is under way: an unexpected error marks it failed too
    return fail("unexpected", `Échec inattendu : ${String(error)}`);
  }
}

/**
 * Writes the notes of the chapters that have slides, a few at a time. A failed
 * chapter does not stop the others, unless Claude is unavailable.
 */
export async function writeNotes(input: NotesInput): Promise<NotesTally> {
  const { course, config, log, logError } = input;
  const prompts = await readPrompts();
  const queue = course.chapters.filter(
    (chapter) =>
      chapter.slides.length > 0 &&
      (input.chapter === undefined || chapter.id === input.chapter),
  );
  const tally = { written: 0, skipped: 0, failed: 0, interrupted: false };

  const write = async (chapter: Chapter) => {
    const result = await writeChapter(chapter, prompts, input);
    if (!result.ok) {
      const { code, message } = result.error;
      tally.failed++;
      tally.interrupted ||=
        code === "claude-unavailable" || code === "claude-not-found";
      logError(`[${chapter.id}] ${message}`);
    } else if (result.skipped) {
      tally.skipped++;
      log(`Fiche déjà à jour : [${chapter.id}]`);
    } else {
      tally.written++;
      const removed =
        result.removals > 0 ? ` (${result.removals} élément(s) retiré(s))` : "";
      log(
        `Fiche écrite : content/${course.slug}/${chapter.id}/notes.json${removed}`,
      );
    }
  };

  // The calls of a chapter follow one another: one call per worker at a time
  const work = async () => {
    while (!tally.interrupted) {
      const chapter = queue.shift();
      if (!chapter) return;
      // Caught here so that no worker outlives the run and its lock
      try {
        await write(chapter);
      } catch (error) {
        tally.failed++;
        logError(`[${chapter.id}] Échec inattendu : ${String(error)}`);
      }
    }
  };
  await Promise.all(Array.from({ length: config.concurrency }, work));
  return tally;
}
