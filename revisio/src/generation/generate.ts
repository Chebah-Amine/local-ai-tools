import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import type { Course } from "../format/course.ts";
import { SUPPORTS } from "../format/supports.ts";
import type { Config } from "./config.ts";
import type {
  ClaudeClient,
  CodeVersion,
  DiagramRenderer,
  Notifier,
  SlideRenderer,
} from "./ports.ts";
import { slugify } from "./slug.ts";
import { writeCards } from "./steps/cards.ts";
import { chapterSlides, splitCourse } from "./steps/chapters.ts";
import { writeDiagrams } from "./steps/diagrams.ts";
import { lockCourse } from "./steps/lock.ts";
import { writeNotes } from "./steps/notes.ts";
import { CourseError, findCourse, prepare } from "./steps/prepare.ts";
import { writeQuizzes } from "./steps/quiz.ts";
import { trackRun } from "./steps/runs.ts";
import { readStudentNotes } from "./steps/student-notes.ts";

export type GenerateContext = {
  coursesDir: string;
  workDir: string;
  contentDir: string;
  claude: ClaudeClient;
  config: Config;
  renderer: SlideRenderer;
  diagramRenderer: DiagramRenderer;
  notifier: Notifier;
  codeVersion: CodeVersion;
  log: (message: string) => void;
  logError: (message: string) => void;
};

function showChapters(course: Course, log: GenerateContext["log"]): void {
  const active = course.chapters.filter((item) => item.slides.length > 0);
  const retired = course.chapters.filter((item) => item.slides.length === 0);
  log(`Chapitres : ${active.length}`);
  for (const chapter of active) {
    const { first, last } = chapterSlides(course, chapter);
    log(
      `- ${chapter.title} [${chapter.id}] : « ${chapter.document} », diapos ${first} à ${last}`,
    );
  }
  if (retired.length === 0) return;
  log(`Chapitres retirés : ${retired.length}`);
  for (const chapter of retired) {
    log(`- ${chapter.title} [${chapter.id}] : « ${chapter.document} »`);
  }
}

type Failures = {
  course: string;
  failedSupports: number;
  splitFailed: boolean;
  /** The run stopped before trying everything. */
  interrupted: boolean;
};

/**
 * What a failed run tells the student, on the terminal and in the notification.
 * It never carries an error message, a file name or course content.
 */
export function summarizeFailures({
  course,
  failedSupports,
  splitFailed,
  interrupted,
}: Failures): string {
  const supports = interrupted ? "Exécution interrompue, supports" : "Supports";
  const summary = `Revisio : échec pour « ${course} ». ${supports} échoués : ${failedSupports}.`;
  return splitFailed ? `${summary} Découpage échoué.` : summary;
}

/** Sends the one notification of a failed run; never throws. */
async function reportFailure(
  failures: Failures,
  { notifier, logError }: GenerateContext,
): Promise<void> {
  const summary = summarizeFailures(failures);
  logError(summary);
  const unsent = (reason: string) =>
    logError(`La notification Windows n'a pas pu être envoyée : ${reason}`);
  try {
    const result = await notifier.notify("Revisio", summary);
    if (!result.ok) unsent(result.error.message);
  } catch (error) {
    unsent(String(error));
  }
}

const USAGE =
  "Usage : npm run generate -- <course-slug> [--chapter <id>] [--support notes|diagrams|quiz|cards] [--force] [--split-only] [--resplit]";

/** The arguments of the command; nothing when they are not understood. */
function readArguments(args: string[]) {
  try {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        chapter: { type: "string" },
        support: { type: "string" },
        force: { type: "boolean", default: false },
        "split-only": { type: "boolean", default: false },
        resplit: { type: "boolean", default: false },
      },
    });
    const [argument, ...extra] = positionals;
    const slug = slugify(argument ?? "");
    const supported =
      values.support === undefined ||
      (SUPPORTS as readonly string[]).includes(values.support);
    if (!slug || extra.length > 0 || !supported || values.chapter === "") {
      return undefined;
    }
    return { slug, ...values };
  } catch {
    return undefined;
  }
}

/** The `generate` command. Returns its exit code. */
export async function generate(
  args: string[],
  context: GenerateContext,
): Promise<number> {
  const options = readArguments(args);
  if (!options) {
    context.logError(USAGE);
    return 1;
  }
  const { slug, chapter } = options;
  let splitting = false;
  let release: (() => Promise<void>) | undefined;
  let run: Awaited<ReturnType<typeof trackRun>> | undefined;
  try {
    // An unknown course leaves nothing behind, not even a lock
    await findCourse(context.coursesDir, slug);
    const lock = await lockCourse(context.workDir, slug);
    if (!lock.ok) {
      // Like a usage error: the run never started, nothing to notify
      context.logError(
        `Une autre génération de « ${slug} » est en cours. Si ce n'est pas le cas, supprimez le verrou : ${lock.file}`,
      );
      return 1;
    }
    release = lock.release;
    run = await trackRun({
      contentDir: join(context.contentDir, slug),
      codeVersion: context.codeVersion,
      logError: context.logError,
    });

    const { courseDir, documents } = await prepare(slug, context);
    // A run killed during the split must leave its start
    await run.started();
    splitting = true;
    const split = await splitCourse({
      slug,
      courseDir,
      folderName: basename(courseDir),
      workDir: join(context.workDir, slug),
      contentDir: join(context.contentDir, slug),
      documents,
      resplit: options.resplit,
      claude: context.claude,
      config: context.config,
      log: context.log,
    });
    await run.started();
    if (!split.ok) throw new CourseError(split.error.message);
    splitting = false;
    showChapters(split.value, context.log);
    const known = split.value.chapters.some(
      (item) => item.id === chapter && item.slides.length > 0,
    );
    if (chapter !== undefined && !known) {
      throw new CourseError(
        `Chapitre inconnu : aucun chapitre avec des diapos n'a l'identifiant « ${chapter} ».`,
      );
    }
    if (options["split-only"]) return 0;
    const notes = await readStudentNotes(courseDir, context.log);
    if (!notes.ok) throw new CourseError(notes.error.message);
    const input = {
      course: split.value,
      workDir: join(context.workDir, slug),
      contentDir: join(context.contentDir, slug),
      documents,
      studentNotes: notes.value,
      chapter,
      force: options.force,
      claude: context.claude,
      config: context.config,
      log: context.log,
      logError: context.logError,
    };
    const wanted = (support: string) =>
      options.support === undefined || options.support === support;
    let failed = 0;
    let interrupted = false;
    let claudeDown = false;
    if (wanted("notes")) {
      const tally = await writeNotes(input);
      context.log(
        `Fiches : ${tally.written} écrite(s), ${tally.skipped} déjà à jour, ${tally.failed} en échec.`,
      );
      ({ failed, interrupted, claudeDown } = tally);
    }
    // An interrupted run of notes means Claude is down: no other call
    if (wanted("diagrams") && !claudeDown) {
      const tally = await writeDiagrams({
        ...input,
        diagramRenderer: context.diagramRenderer,
      });
      context.log(
        `Schémas : ${tally.written} chapitre(s) écrit(s), ${tally.skipped} déjà à jour, ${tally.failed} en échec.`,
      );
      failed += tally.failed;
      ({ interrupted, claudeDown } = tally);
    }
    // Quiz and cards need no browser: a missing Edge does not stop them
    if (wanted("quiz") && !claudeDown) {
      const tally = await writeQuizzes(input);
      context.log(
        `QCM : ${tally.written} chapitre(s) écrit(s), ${tally.skipped} déjà à jour, ${tally.failed} en échec.`,
      );
      failed += tally.failed;
      interrupted ||= tally.interrupted;
      ({ claudeDown } = tally);
    }
    if (wanted("cards") && !claudeDown) {
      const tally = await writeCards(input);
      context.log(
        `Cartes : ${tally.written} chapitre(s) écrit(s), ${tally.skipped} déjà à jour, ${tally.failed} en échec.`,
      );
      failed += tally.failed;
      interrupted ||= tally.interrupted;
    }
    if (failed === 0) return 0;
    await reportFailure(
      { course: slug, failedSupports: failed, splitFailed: false, interrupted },
      context,
    );
    return 1;
  } catch (error) {
    if (error instanceof CourseError) context.logError(error.message);
    else context.logError(`Échec inattendu : ${String(error)}`);
    await reportFailure(
      {
        course: slug,
        failedSupports: 0,
        splitFailed: splitting,
        interrupted: true,
      },
      context,
    );
    return 1;
  } finally {
    await run?.ended();
    await release?.();
  }
}
