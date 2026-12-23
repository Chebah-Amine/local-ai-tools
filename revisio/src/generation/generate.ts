import { basename, join } from "node:path";
import type { Course } from "../format/course.ts";
import type { Config } from "./config.ts";
import type { ClaudeClient, Notifier, SlideRenderer } from "./ports.ts";
import { slugify } from "./slug.ts";
import { chapterSlides, splitCourse } from "./steps/chapters.ts";
import { writeNotes } from "./steps/notes.ts";
import { CourseError, prepare } from "./steps/prepare.ts";
import { readStudentNotes } from "./steps/student-notes.ts";

export type GenerateContext = {
  coursesDir: string;
  workDir: string;
  contentDir: string;
  claude: ClaudeClient;
  config: Config;
  renderer: SlideRenderer;
  notifier: Notifier;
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
};

/**
 * What a failed run tells the student, on the terminal and in the notification.
 * It never carries an error message, a file name or course content.
 */
export function summarizeFailures({
  course,
  failedSupports,
  splitFailed,
}: Failures): string {
  const summary = `Revisio : échec pour « ${course} ». Exécution interrompue, supports échoués : ${failedSupports}.`;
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

/** The `generate` command. Returns its exit code. */
export async function generate(
  args: string[],
  context: GenerateContext,
): Promise<number> {
  const [argument, ...extra] = args.filter(
    (arg) => arg !== "--split-only" && arg !== "--resplit",
  );
  const slug = slugify(argument ?? "");
  if (!slug || argument?.startsWith("--") || extra.length > 0) {
    context.logError(
      "Usage : npm run generate -- <course-slug> [--split-only] [--resplit]",
    );
    return 1;
  }
  let splitting = false;
  let failedSupports = 0;
  try {
    const { courseDir, documents } = await prepare(slug, context);
    splitting = true;
    const split = await splitCourse({
      slug,
      courseDir,
      folderName: basename(courseDir),
      workDir: join(context.workDir, slug),
      contentDir: join(context.contentDir, slug),
      documents,
      resplit: args.includes("--resplit"),
      claude: context.claude,
      config: context.config,
      log: context.log,
    });
    if (!split.ok) throw new CourseError(split.error.message);
    splitting = false;
    showChapters(split.value, context.log);
    if (args.includes("--split-only")) return 0;

    const notes = await readStudentNotes(courseDir, context.log);
    if (!notes.ok) throw new CourseError(notes.error.message);
    // A support is under way: an unexpected error counts it as failed too
    failedSupports = 1;
    const written = await writeNotes({
      course: split.value,
      workDir: join(context.workDir, slug),
      contentDir: join(context.contentDir, slug),
      documents,
      studentNotes: notes.value,
      claude: context.claude,
      config: context.config,
      log: context.log,
    });
    if (!written.ok) throw new CourseError(written.error.message);
    return 0;
  } catch (error) {
    if (error instanceof CourseError) context.logError(error.message);
    else context.logError(`Échec inattendu : ${String(error)}`);
    await reportFailure(
      { course: slug, failedSupports, splitFailed: splitting },
      context,
    );
    return 1;
  }
}
