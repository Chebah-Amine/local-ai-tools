import { copyFile, mkdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import type { Chapter } from "../../format/course.ts";
import {
  DIAGRAMS_FORMAT_VERSION,
  type Diagram,
  diagramsAnswerSchema,
  diagramsSchema,
  notesHash,
} from "../../format/diagrams.ts";
import { type Notes, notesSchema } from "../../format/notes.ts";
import {
  type ClaudeCall,
  STATUS_FORMAT_VERSION,
  type SupportStatus,
  supportStatusSchema,
} from "../../format/status.ts";
import { diagramsFingerprint } from "../checks/fingerprint.ts";
import { notesFor } from "../checks/notes.ts";
import type { ClaudeError, DiagramRenderer } from "../ports.ts";
import { type CheckedDiagrams, checkDiagrams } from "./diagram-check.ts";
import { readJson, writeJson } from "./files.ts";
import type { NotesInput, NotesTally } from "./notes.ts";

/** What the diagrams need: the inputs of the sheets and a browser. */
export type DiagramsInput = NotesInput & { diagramRenderer: DiagramRenderer };

type Prompts = { draw: string; review: string; repair: string };

type DiagramsError = {
  code:
    | ClaudeError["code"]
    | Extract<CheckedDiagrams, { ok: false }>["error"]["code"]
    | "invalid-state"
    | "preparation-failed"
    | "refused-diagrams"
    | "unexpected"
    | "write-failed";
  message: string;
};

type Failed = { ok: false; error: DiagramsError };
type Written =
  | { ok: true; outcome: "written" | "up-to-date" }
  /** Nothing to draw from: not a failure. */
  | { ok: true; outcome: "ignored"; reason: string };

/** The notes of a chapter, when their last attempt made them `ready`. */
async function readyNotes(folder: string): Promise<Notes | undefined> {
  const status = await readJson(
    join(folder, "notes.status.json"),
    supportStatusSchema,
  );
  if (!status.ok || status.value?.state !== "ready") return undefined;
  const notes = await readJson(join(folder, "notes.json"), notesSchema);
  return notes.ok ? notes.value : undefined;
}

/**
 * The notes as Claude reads them, with the current position of each cited slide.
 * A source whose slide left the course is left out.
 */
function withPositions({ sections }: Notes, positions: Map<string, number>) {
  const cited = new Set<number>();
  const notes = sections.map(({ title, elements }) => ({
    title,
    elements: elements.map((element) => {
      if (!("sources" in element)) return element;
      const sources = element.sources.flatMap(
        ({ document, slide, ...source }): object[] => {
          if (source.location === "student-notes") {
            return [{ ...source, file: document }];
          }
          const position = slide === undefined ? slide : positions.get(slide);
          if (position === undefined) return [];
          cited.add(position);
          return [{ ...source, slide: position }];
        },
      );
      return { ...element, sources };
    }),
  }));
  return { notes, cited: [...cited].sort((a, b) => a - b) };
}

/**
 * Copies the images of the cited slides in the folder of the chapter, the only
 * one Claude can read, and gathers what it receives.
 */
async function prepareRequest(
  chapter: Chapter,
  current: Notes,
  input: NotesInput,
) {
  const { course, config, documents, workDir } = input;
  const frozen = course.documents.find(
    (item) => item.file === chapter.document,
  );
  const prepared = documents.find((item) => item.file === chapter.document);
  const { notes, cited } = withPositions(
    current,
    new Map(frozen?.slides.map(({ id, position }) => [id, position])),
  );

  const cwd = join(workDir, "chapters", chapter.id);
  await rm(cwd, { recursive: true, force: true });
  await mkdir(cwd, { recursive: true });
  const slides = cited.map((position) => ({
    position,
    image: `slide-${position}.png`,
  }));
  for (const { position, image } of slides) {
    const slide = prepared?.slides[position - 1];
    if (!slide) throw new Error(`no prepared slide ${position}`);
    await copyFile(join(workDir, slide.image), join(cwd, image));
  }

  return {
    cwd,
    material: {
      language: course.language,
      chapter: { title: chapter.title, document: chapter.document },
      maxDiagrams: config.maxDiagrams,
      notes,
      slides,
    },
    limits: {
      // Each image read may cost a turn
      maxTurns: config.claude.maxTurns + slides.length,
      timeoutMs: config.claude.timeoutMinutes * 60_000,
    },
  };
}

/** Fingerprints of the slides of a chapter, in order. */
function slideFingerprints(chapter: Chapter, { course }: NotesInput) {
  const frozen = course.documents.find(
    (item) => item.file === chapter.document,
  );
  return (frozen?.slides ?? [])
    .filter(({ id }) => chapter.slides.includes(id))
    .sort((a, b) => a.position - b.position)
    .map(({ fingerprint }) => fingerprint);
}

/**
 * Writes the diagrams of one chapter and the state of this attempt, unless there
 * is nothing to draw from or they were drawn from the same inputs.
 */
async function writeChapter(
  chapter: Chapter,
  prompts: Prompts,
  input: DiagramsInput,
): Promise<Written | Failed> {
  const folder = join(input.contentDir, chapter.id);
  const current = await readyNotes(folder);
  if (!current) {
    return { ok: true, outcome: "ignored", reason: "pas de fiche prête" };
  }
  const citable = current.sections.some((section) =>
    section.elements.some((element) => element.nature !== "complement"),
  );
  if (!citable) {
    return {
      ok: true,
      outcome: "ignored",
      reason: "la fiche ne contient que des Compléments",
    };
  }

  const statusPath = join(folder, "diagrams.status.json");
  const previous = await readJson(statusPath, supportStatusSchema);
  // Left as it is: overwriting it would lose the tokens already counted
  if (!previous.ok) {
    return {
      ok: false,
      error: {
        code: "invalid-state",
        message: `diagrams.status.json illisible : ${previous.error.message}`,
      },
    };
  }
  const last = previous.value;
  const calls = last?.state === "failed" ? [...last.calls] : [];
  // What the version still on disk cost, for the token score
  const readyCalls = last?.state === "ready" ? last.calls : last?.readyCalls;
  let fingerprint: string | undefined;
  // False once a partial version replaces the file: it is not a `ready` one
  let keepsReady = true;
  const writeStatus = (state: SupportStatus["state"], reason?: string) =>
    writeJson(statusPath, {
      formatVersion: STATUS_FORMAT_VERSION,
      state,
      ...(reason !== undefined && { reason }),
      ...(fingerprint !== undefined && { fingerprint }),
      calls,
      ...(state === "failed" &&
        keepsReady &&
        readyCalls !== undefined && { readyCalls }),
    } satisfies SupportStatus);
  const fail = async (
    code: DiagramsError["code"],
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

  const generateDiagrams = async (): Promise<Written | Failed> => {
    const notes = await notesHash(current);
    fingerprint = diagramsFingerprint({
      slides: slideFingerprints(chapter, input),
      studentNotes: notesFor(chapter, input.course, input.studentNotes),
      language: input.course.language,
      prompts,
      notes,
    });
    if (
      !input.force &&
      last?.state === "ready" &&
      last.fingerprint === fingerprint
    ) {
      const written = await readJson(
        join(folder, "diagrams.json"),
        diagramsSchema,
      );
      if (written.ok && written.value) {
        return { ok: true, outcome: "up-to-date" };
      }
    }

    input.log(`Schémas : Claude dessine « ${chapter.title} » [${chapter.id}]…`);
    let prepared: Awaited<ReturnType<typeof prepareRequest>>;
    try {
      prepared = await prepareRequest(chapter, current, input);
    } catch (error) {
      return fail(
        "preparation-failed",
        `Préparation des schémas impossible : ${String(error)}`,
      );
    }
    const { cwd, material, limits } = prepared;
    const result = await input.claude.ask({
      step: "diagrams",
      support: "diagrams",
      cwd,
      systemPrompt: prompts.draw,
      input: JSON.stringify(material),
      schema: diagramsAnswerSchema(input.config.maxDiagrams),
      settings: { ...input.config.steps.diagrams, ...limits },
    });
    await record(result.call);
    if (!result.ok) return fail(result.error.code, result.error.message);

    const checked = await checkDiagrams(
      result.value.diagrams.map((diagram, index) => ({
        id: `d${index + 1}`,
        ...diagram,
      })),
      {
        claude: input.claude,
        renderer: input.diagramRenderer,
        config: input.config,
        cwd,
        sheet: current,
        material,
        prompts,
        limits,
        onCall: record,
        log: input.log,
      },
    );
    if (!checked.ok) {
      const { code, message } = checked.error;
      return fail(
        code,
        code === "edge-absent"
          ? `Microsoft Edge est requis pour vérifier les schémas : ${message}`
          : message,
      );
    }
    return publish(notes, checked);
  };

  const write = (notes: string, diagrams: (Diagram & { id: string })[]) =>
    writeJson(join(folder, "diagrams.json"), {
      formatVersion: DIAGRAMS_FORMAT_VERSION,
      notes,
      diagrams,
    });

  /** Whether the file on disk is a `ready` version for the current sheet. */
  const hasReadyVersion = async (notes: string) => {
    if (readyCalls === undefined) return false;
    const written = await readJson(
      join(folder, "diagrams.json"),
      diagramsSchema,
    );
    return written.ok && written.value?.notes === notes;
  };

  /**
   * Refused diagrams are never written; the accepted ones are written without
   * them only when no `ready` version would be lost (AD-9).
   */
  const publish = async (
    notes: string,
    { accepted, defects }: Extract<CheckedDiagrams, { ok: true }>,
  ): Promise<Written | Failed> => {
    const refused = defects.length > 0;
    const writes =
      !refused || (accepted.length > 0 && !(await hasReadyVersion(notes)));
    if (writes) {
      if (refused) {
        // Before the file: a run stopped in between must not call it `ready`
        keepsReady = false;
        await writeStatus("failed", "Génération interrompue.");
      }
      try {
        await write(notes, accepted);
      } catch (error) {
        // The file on disk is still the previous one
        keepsReady = true;
        return fail(
          "write-failed",
          `Écriture de diagrams.json impossible : ${String(error)}`,
        );
      }
    }
    if (refused) {
      return fail("refused-diagrams", `Schémas refusés : ${defects.join(" ")}`);
    }
    await writeStatus("ready");
    return { ok: true, outcome: "written" };
  };

  try {
    return await generateDiagrams();
  } catch (error) {
    // The support is under way: an unexpected error marks it failed too
    return fail("unexpected", `Échec inattendu : ${String(error)}`);
  }
}

/**
 * Draws the diagrams of the chapters from their verified notes, a few at a time.
 * A failed chapter does not stop the others, unless Claude is unavailable.
 */
export async function writeDiagrams(input: DiagramsInput): Promise<NotesTally> {
  const { course, config, log, logError } = input;
  const read = (name: string) =>
    readFile(new URL(`../../../prompts/${name}.md`, import.meta.url), "utf8");
  const [draw, review, repair] = await Promise.all([
    read("diagrams"),
    read("diagrams-review"),
    read("diagrams-repair"),
  ]);
  const prompts = { draw, review, repair: `${draw}\n\n${repair}` };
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
        code === "claude-unavailable" ||
        code === "claude-not-found" ||
        code === "edge-absent";
      logError(`[${chapter.id}] ${message}`);
    } else if (result.outcome === "ignored") {
      log(`Schémas ignorés : [${chapter.id}], ${result.reason}.`);
    } else if (result.outcome === "up-to-date") {
      tally.skipped++;
      log(`Schémas déjà à jour : [${chapter.id}]`);
    } else {
      tally.written++;
      log(
        `Schémas écrits : content/${course.slug}/${chapter.id}/diagrams.json`,
      );
    }
  };

  // One call per worker at a time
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
