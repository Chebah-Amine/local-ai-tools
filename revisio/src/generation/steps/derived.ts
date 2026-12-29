import { mkdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import type { z } from "zod";
import type { Chapter } from "../../format/course.ts";
import { notesHash } from "../../format/diagrams.ts";
import type { Notes } from "../../format/notes.ts";
import type { DerivedFingerprintInput } from "../checks/fingerprint.ts";
import { notesFor } from "../checks/notes.ts";
import type { Config } from "../config.ts";
import type { ClaudeError } from "../ports.ts";
import { checkDerived } from "./derived-check.ts";
import { slideFingerprints } from "./diagram-material.ts";
import { readJson, writeJson } from "./files.ts";
import type { NotesInput } from "./notes.ts";
import { isCitable, readyNotes } from "./sheet.ts";
import {
  attempt,
  type Done,
  type Failed,
  runQueue,
  type StatusKeeper,
  type Tally,
} from "./support.ts";
import { askAndRecord } from "./verify.ts";

/** The shape of an answer of Claude and what the cycle takes from it. */
export type Shape<Out> = {
  schema: z.ZodType<unknown>;
  read: (value: unknown) => Out;
};

export function shape<T, Out>(
  schema: z.ZodType<T>,
  read: (value: T) => Out,
): Shape<Out> {
  // The client gives back only what the schema has parsed
  return { schema, read: (value) => read(value as T) };
}

/** A support made of items written from the sheet of a chapter. */
export type Derived<Content extends object> = {
  support: "quiz" | "cards";
  /** What one item is called in what Claude reads and answers. */
  item: "question" | "card";
  idPrefix: string;
  /** The most items of a chapter, as configured and as Claude reads it. */
  limit: { key: "maxQuestions" | "maxCards"; of: (config: Config) => number };
  answer: Shape<Content[]>;
  review: Shape<{ id: string; reason: string }[]>;
  repair: Shape<{ id: string; content: Content }[]>;
  /** What the code refuses on one item, knowing the other sound ones. */
  defects: (
    id: string,
    content: Content,
    sheet: Notes,
    sound: Content[],
  ) => string[];
  /** The item as written in the file, when it differs from the checked one. */
  publish?: (item: Content & { id: string }) => Content & { id: string };
  version: number;
  fileSchema: z.ZodType<unknown>;
  fingerprint: (input: DerivedFingerprintInput) => string;
  messages: {
    ignored: (chapter: string, reason: string) => string;
    upToDate: (chapter: string) => string;
    writing: (chapter: Chapter) => string;
    written: (path: string) => string;
    reviewing: (count: number) => string;
    repairing: (count: number) => string;
    unknownItem: (name: string) => string;
    noValidItem: (defects: string) => string;
  };
};

type Prompts = { write: string; review: string; repair: string };

type ErrorCode = ClaudeError["code"] | "no-item" | "write-failed";

/** The notes as Claude reads them: no source, and no complement to cite. */
function material(notes: Notes) {
  return notes.sections.flatMap(({ title, elements }) => {
    const kept = elements.flatMap((element) => {
      if (element.nature === "complement") return [];
      const { id, nature, block } = element;
      return [
        element.nature === "correction"
          ? {
              id,
              nature,
              block,
              statement: element.statement,
              reason: element.reason,
            }
          : { id, nature, block },
      ];
    });
    return kept.length > 0 ? [{ title, elements: kept }] : [];
  });
}

/**
 * Writes the support of one chapter and the state of this attempt, unless there
 * is nothing to ask about or it was written from the same inputs.
 */
async function writeChapter<Content extends object>(
  derived: Derived<Content>,
  chapter: Chapter,
  prompts: Prompts,
  input: NotesInput,
): Promise<Done | Failed<string>> {
  const ignored = (reason: string): Done => ({
    ok: true,
    outcome: "ignored",
    log: derived.messages.ignored(chapter.id, reason),
  });
  const folder = join(input.contentDir, chapter.id);
  const current = await readyNotes(folder);
  if (!current) {
    return ignored("pas de fiche prête");
  }
  if (!isCitable(current)) {
    return ignored("la fiche ne contient que des Compléments");
  }

  return attempt(folder, derived.support, (status) =>
    askChapter(derived, chapter, current, folder, status, prompts, input),
  );
}

async function askChapter<Content extends object>(
  derived: Derived<Content>,
  chapter: Chapter,
  current: Notes,
  folder: string,
  status: StatusKeeper,
  prompts: Prompts,
  input: NotesInput,
): Promise<Done | Failed<ErrorCode>> {
  const { support, messages } = derived;
  const file = join(folder, `${support}.json`);
  const notes = await notesHash(current);
  status.fingerprint = derived.fingerprint({
    slides: slideFingerprints(chapter, input),
    studentNotes: notesFor(chapter, input.course, input.studentNotes),
    language: input.course.language,
    prompts,
    notes,
  });
  if (
    !input.force &&
    status.last?.state === "ready" &&
    status.last.fingerprint === status.fingerprint
  ) {
    const written = await readJson(file, derived.fileSchema);
    if (written.ok && written.value) {
      return {
        ok: true,
        outcome: "up-to-date",
        log: messages.upToDate(chapter.id),
      };
    }
  }

  input.log(messages.writing(chapter));
  const cwd = join(input.workDir, support, chapter.id);
  await rm(cwd, { recursive: true, force: true });
  await mkdir(cwd, { recursive: true });
  const { config } = input;
  const limit = derived.limit.of(config);
  const request = {
    language: input.course.language,
    chapter: { title: chapter.title },
    [derived.limit.key]: limit,
    notes: material(current),
  };
  const limits = {
    maxTurns: config.claude.maxTurns,
    timeoutMs: config.claude.timeoutMinutes * 60_000,
  };
  const result = await askAndRecord(
    { claude: input.claude, onCall: status.record },
    {
      step: support,
      support,
      cwd,
      systemPrompt: prompts.write,
      input: JSON.stringify(request),
      schema: derived.answer.schema,
      settings: { ...config.steps[support], ...limits },
    },
  );
  if (!result.ok) return status.fail(result.error.code, result.error.message);

  // The surplus is cut before the checks: no token is spent reviewing it
  const contents = derived.answer.read(result.value).slice(0, limit);
  const checked = await checkDerived(derived, contents, {
    claude: input.claude,
    config,
    cwd,
    sheet: current,
    material: request,
    prompts,
    limits,
    onCall: status.record,
    log: input.log,
  });
  if (!checked.ok) {
    return status.fail(checked.error.code, checked.error.message);
  }

  status.removals = checked.removals;
  if (checked.accepted.length === 0) {
    return status.fail(
      "no-item",
      messages.noValidItem(checked.defects.join(" ")),
    );
  }
  try {
    await writeJson(file, {
      formatVersion: derived.version,
      notes,
      [`${derived.item}s`]: derived.publish
        ? checked.accepted.map(derived.publish)
        : checked.accepted,
    });
  } catch (error) {
    return status.fail(
      "write-failed",
      `Écriture de ${support}.json impossible : ${String(error)}`,
    );
  }
  await status.write("ready");
  return {
    ok: true,
    outcome: "written",
    log: messages.written(
      `content/${input.course.slug}/${chapter.id}/${support}.json`,
    ),
  };
}

/**
 * Writes one derived support of the chapters from their verified notes, a few
 * at a time. A failed chapter does not stop the others, unless Claude is
 * missing.
 */
export async function writeDerived<Content extends object>(
  derived: Derived<Content>,
  input: NotesInput,
): Promise<Tally> {
  const read = (suffix: string) =>
    readFile(
      new URL(
        `../../../prompts/${derived.support}${suffix}.md`,
        import.meta.url,
      ),
      "utf8",
    );
  const [write, review, repair] = await Promise.all([
    read(""),
    read("-review"),
    read("-repair"),
  ]);
  const prompts = { write, review, repair: `${write}\n\n${repair}` };
  return runQueue(input, (chapter) =>
    writeChapter(derived, chapter, prompts, input),
  );
}
