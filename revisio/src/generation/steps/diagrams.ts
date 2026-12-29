import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Chapter } from "../../format/course.ts";
import {
  DIAGRAMS_FORMAT_VERSION,
  type Diagram,
  diagramsAnswerSchema,
  diagramsSchema,
  notesHash,
} from "../../format/diagrams.ts";
import type { Notes } from "../../format/notes.ts";
import { diagramsFingerprint } from "../checks/fingerprint.ts";
import { notesFor } from "../checks/notes.ts";
import type { ClaudeError, DiagramRenderer } from "../ports.ts";
import { type CheckedDiagrams, checkDiagrams } from "./diagram-check.ts";
import { prepareRequest, slideFingerprints } from "./diagram-material.ts";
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

/** What the diagrams need: the inputs of the sheets and a browser. */
export type DiagramsInput = NotesInput & { diagramRenderer: DiagramRenderer };

type Prompts = { draw: string; review: string; repair: string };

type DiagramsErrorCode =
  | ClaudeError["code"]
  | Extract<CheckedDiagrams, { ok: false }>["error"]["code"]
  | "preparation-failed"
  | "refused-diagrams"
  | "write-failed";

const ignored = (chapter: Chapter, reason: string): Done => ({
  ok: true,
  outcome: "ignored",
  log: `Schémas ignorés : [${chapter.id}], ${reason}.`,
});

/**
 * Writes the diagrams of one chapter and the state of this attempt, unless there
 * is nothing to draw from or they were drawn from the same inputs.
 */
async function writeChapter(
  chapter: Chapter,
  prompts: Prompts,
  input: DiagramsInput,
): Promise<Done | Failed<string>> {
  const folder = join(input.contentDir, chapter.id);
  const current = await readyNotes(folder);
  if (!current) {
    return ignored(chapter, "pas de fiche prête");
  }
  if (!isCitable(current)) {
    return ignored(chapter, "la fiche ne contient que des Compléments");
  }

  return attempt(folder, "diagrams", (status) =>
    drawChapter(chapter, current, folder, status, prompts, input),
  );
}

async function drawChapter(
  chapter: Chapter,
  current: Notes,
  folder: string,
  status: StatusKeeper,
  prompts: Prompts,
  input: DiagramsInput,
): Promise<Done | Failed<DiagramsErrorCode>> {
  const write = (notes: string, diagrams: (Diagram & { id: string })[]) =>
    writeJson(join(folder, "diagrams.json"), {
      formatVersion: DIAGRAMS_FORMAT_VERSION,
      notes,
      diagrams,
    });

  /** Whether the file on disk is a `ready` version for the current sheet. */
  const hasReadyVersion = async (notes: string) => {
    if (status.readyCalls === undefined) return false;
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
  ): Promise<Done | Failed<DiagramsErrorCode>> => {
    const refused = defects.length > 0;
    const writes =
      !refused || (accepted.length > 0 && !(await hasReadyVersion(notes)));
    if (writes) {
      if (refused) {
        // Before the file: a run stopped in between must not call it `ready`
        status.keepsReady = false;
        await status.write("failed", "Génération interrompue.");
      }
      try {
        await write(notes, accepted);
      } catch (error) {
        // The file on disk is still the previous one
        status.keepsReady = true;
        return status.fail(
          "write-failed",
          `Écriture de diagrams.json impossible : ${String(error)}`,
        );
      }
    }
    if (refused) {
      return status.fail(
        "refused-diagrams",
        `Schémas refusés : ${defects.join(" ")}`,
      );
    }
    await status.write("ready");
    return {
      ok: true,
      outcome: "written",
      log: `Schémas écrits : content/${input.course.slug}/${chapter.id}/diagrams.json`,
    };
  };

  const notes = await notesHash(current);
  status.fingerprint = diagramsFingerprint({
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
    const written = await readJson(
      join(folder, "diagrams.json"),
      diagramsSchema,
    );
    if (written.ok && written.value) {
      return {
        ok: true,
        outcome: "up-to-date",
        log: `Schémas déjà à jour : [${chapter.id}]`,
      };
    }
  }

  input.log(`Schémas : Claude dessine « ${chapter.title} » [${chapter.id}]…`);
  let prepared: Awaited<ReturnType<typeof prepareRequest>>;
  try {
    prepared = await prepareRequest(chapter, current, input);
  } catch (error) {
    return status.fail(
      "preparation-failed",
      `Préparation des schémas impossible : ${String(error)}`,
    );
  }
  const { cwd, material, limits } = prepared;
  const call = { claude: input.claude, onCall: status.record };
  const result = await askAndRecord(call, {
    step: "diagrams",
    support: "diagrams",
    cwd,
    systemPrompt: prompts.draw,
    input: JSON.stringify(material),
    schema: diagramsAnswerSchema(input.config.maxDiagrams),
    settings: { ...input.config.steps.diagrams, ...limits },
  });
  if (!result.ok) return status.fail(result.error.code, result.error.message);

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
      onCall: status.record,
      log: input.log,
    },
  );
  if (!checked.ok) {
    const { code, message } = checked.error;
    return status.fail(
      code,
      code === "edge-absent"
        ? `Microsoft Edge est requis pour vérifier les schémas : ${message}`
        : message,
    );
  }
  return publish(notes, checked);
}

/**
 * Draws the diagrams of the chapters from their verified notes, a few at a time.
 * A failed chapter does not stop the others, unless Claude or Edge is missing.
 */
export async function writeDiagrams(input: DiagramsInput): Promise<Tally> {
  const read = (name: string) =>
    readFile(new URL(`../../../prompts/${name}.md`, import.meta.url), "utf8");
  const [draw, review, repair] = await Promise.all([
    read("diagrams"),
    read("diagrams-review"),
    read("diagrams-repair"),
  ]);
  const prompts = { draw, review, repair: `${draw}\n\n${repair}` };
  return runQueue(input, (chapter) => writeChapter(chapter, prompts, input));
}
