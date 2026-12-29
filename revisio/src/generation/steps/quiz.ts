import { mkdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import type { Chapter } from "../../format/course.ts";
import { notesHash } from "../../format/diagrams.ts";
import type { Notes } from "../../format/notes.ts";
import {
  QUIZ_FORMAT_VERSION,
  quizAnswerSchema,
  quizSchema,
} from "../../format/quiz.ts";
import { quizFingerprint } from "../checks/fingerprint.ts";
import { notesFor } from "../checks/notes.ts";
import { orderChoices } from "../checks/quiz.ts";
import type { ClaudeError } from "../ports.ts";
import { slideFingerprints } from "./diagram-material.ts";
import { readJson, writeJson } from "./files.ts";
import type { NotesInput } from "./notes.ts";
import { checkQuiz } from "./quiz-check.ts";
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

type Prompts = { write: string; review: string; repair: string };

type QuizErrorCode = ClaudeError["code"] | "no-question" | "write-failed";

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

const ignored = (chapter: Chapter, reason: string): Done => ({
  ok: true,
  outcome: "ignored",
  log: `QCM ignorés : [${chapter.id}], ${reason}.`,
});

/**
 * Writes the quiz of one chapter and the state of this attempt, unless there
 * is nothing to ask about or it was written from the same inputs.
 */
async function writeChapter(
  chapter: Chapter,
  prompts: Prompts,
  input: NotesInput,
): Promise<Done | Failed<string>> {
  const folder = join(input.contentDir, chapter.id);
  const current = await readyNotes(folder);
  if (!current) {
    return ignored(chapter, "pas de fiche prête");
  }
  if (!isCitable(current)) {
    return ignored(chapter, "la fiche ne contient que des Compléments");
  }

  return attempt(folder, "quiz", (status) =>
    askChapter(chapter, current, folder, status, prompts, input),
  );
}

async function askChapter(
  chapter: Chapter,
  current: Notes,
  folder: string,
  status: StatusKeeper,
  prompts: Prompts,
  input: NotesInput,
): Promise<Done | Failed<QuizErrorCode>> {
  const file = join(folder, "quiz.json");
  const notes = await notesHash(current);
  status.fingerprint = quizFingerprint({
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
    const written = await readJson(file, quizSchema);
    if (written.ok && written.value) {
      return {
        ok: true,
        outcome: "up-to-date",
        log: `QCM déjà à jour : [${chapter.id}]`,
      };
    }
  }

  input.log(`QCM : Claude interroge « ${chapter.title} » [${chapter.id}]…`);
  const cwd = join(input.workDir, "quiz", chapter.id);
  await rm(cwd, { recursive: true, force: true });
  await mkdir(cwd, { recursive: true });
  const { config } = input;
  const request = {
    language: input.course.language,
    chapter: { title: chapter.title },
    maxQuestions: config.maxQuestions,
    notes: material(current),
  };
  const limits = {
    maxTurns: config.claude.maxTurns,
    timeoutMs: config.claude.timeoutMinutes * 60_000,
  };
  const result = await askAndRecord(
    { claude: input.claude, onCall: status.record },
    {
      step: "quiz",
      support: "quiz",
      cwd,
      systemPrompt: prompts.write,
      input: JSON.stringify(request),
      schema: quizAnswerSchema,
      settings: { ...config.steps.quiz, ...limits },
    },
  );
  if (!result.ok) return status.fail(result.error.code, result.error.message);

  // The surplus is cut before the checks: no token is spent reviewing it
  const questions = result.value.questions
    .slice(0, config.maxQuestions)
    .map((question, index) => ({ id: `q${index + 1}`, ...question }));
  const checked = await checkQuiz(questions, {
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
      "no-question",
      `Aucune question valide : ${checked.defects.join(" ")}`,
    );
  }
  try {
    await writeJson(file, {
      formatVersion: QUIZ_FORMAT_VERSION,
      notes,
      questions: checked.accepted.map(orderChoices),
    });
  } catch (error) {
    return status.fail(
      "write-failed",
      `Écriture de quiz.json impossible : ${String(error)}`,
    );
  }
  await status.write("ready");
  return {
    ok: true,
    outcome: "written",
    log: `QCM écrit : content/${input.course.slug}/${chapter.id}/quiz.json`,
  };
}

/**
 * Writes the quiz of the chapters from their verified notes, a few at a time.
 * A failed chapter does not stop the others, unless Claude is missing.
 */
export async function writeQuizzes(input: NotesInput): Promise<Tally> {
  const read = (name: string) =>
    readFile(new URL(`../../../prompts/${name}.md`, import.meta.url), "utf8");
  const [write, review, repair] = await Promise.all([
    read("quiz"),
    read("quiz-review"),
    read("quiz-repair"),
  ]);
  const prompts = { write, review, repair: `${write}\n\n${repair}` };
  return runQueue(input, (chapter) => writeChapter(chapter, prompts, input));
}
