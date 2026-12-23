import { randomUUID } from "node:crypto";
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { basename, join, relative, sep } from "node:path";
import type { Course } from "../format/course.ts";
import { readPdf } from "./adapters/pdf.ts";
import { readPresentation, type Slide } from "./adapters/pptx.ts";
import type { Config } from "./config.ts";
import type { ClaudeClient, Notifier, SlideRenderer } from "./ports.ts";
import { slugify } from "./slug.ts";
import { chapterSlides, splitCourse } from "./steps/chapters.ts";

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

type Presentation = { file: string; bytes: Uint8Array; slides: Slide[] };
type Document = {
  file: string;
  slides: Slide[];
  /** Writes one image per slide in `imageDir` and returns their paths. */
  writeImages(
    renderer: SlideRenderer,
    stagingDir: string,
    imageDir: string,
  ): Promise<string[]>;
};

/** An expected failure, whose message is meant for the student. */
class CourseError extends Error {}

const naturalOrder = new Intl.Collator("fr", { numeric: true });

async function findCourse(coursesDir: string, slug: string): Promise<string> {
  const entries = await readdir(coursesDir, { withFileTypes: true }).catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return [];
      throw error;
    },
  );
  const matches = entries
    .filter((entry) => entry.isDirectory() && slugify(entry.name) === slug)
    .map((entry) => entry.name);
  const [match, ...others] = matches;
  if (match === undefined) {
    throw new CourseError(`Cours inconnu : aucun dossier pour « ${slug} ».`);
  }
  if (others.length > 0) {
    const names = matches.map((name) => `« ${name} »`).join(" et ");
    throw new CourseError(
      `Les dossiers ${names} donnent le même identifiant « ${slug} » : renommez-en un.`,
    );
  }
  return join(coursesDir, match);
}

async function readDocument(
  courseDir: string,
  file: string,
): Promise<Document> {
  const bytes = await readFile(join(courseDir, file));
  const unreadable = (message: string) =>
    new CourseError(`Fichier illisible : « ${file} » (${message}).`);

  if (file.toLowerCase().endsWith(".pdf")) {
    const result = await readPdf(bytes);
    if (!result.ok) throw unreadable(result.error.message);
    const { slides, images } = result.value;
    return {
      file,
      slides,
      writeImages: (_, __, imageDir) => writePages(images, imageDir),
    };
  }

  const result = readPresentation(bytes);
  if (!result.ok) throw unreadable(result.error.message);
  const presentation = { file, bytes, slides: result.value };
  return {
    file,
    slides: result.value,
    writeImages: (renderer, stagingDir, imageDir) =>
      renderDocument(renderer, presentation, stagingDir, imageDir),
  };
}

async function readDocuments(courseDir: string): Promise<Document[]> {
  const files = (await readdir(courseDir, { withFileTypes: true }))
    .filter(
      (entry) =>
        entry.isFile() &&
        /\.(pptx|pdf)$/i.test(entry.name) &&
        // Lock file that PowerPoint leaves beside an open presentation
        !entry.name.startsWith("~$"),
    )
    .map((entry) => entry.name)
    .sort(naturalOrder.compare);
  if (files.length === 0) {
    throw new CourseError("Ce cours ne contient aucun fichier .pptx ni .pdf.");
  }

  const documents: Document[] = [];
  for (const file of files) {
    documents.push(await readDocument(courseDir, file));
  }
  return documents;
}

async function writePages(
  images: Uint8Array[],
  imageDir: string,
): Promise<string[]> {
  await mkdir(imageDir);
  return Promise.all(
    images.map(async (image, index) => {
      const path = join(imageDir, `${index + 1}.png`);
      await writeFile(path, image);
      return path;
    }),
  );
}

async function renderDocument(
  renderer: SlideRenderer,
  { file, bytes, slides }: Presentation,
  stagingDir: string,
  imageDir: string,
): Promise<string[]> {
  await mkdir(imageDir);
  // PowerPoint opens a copy, so that nothing is ever written under cours/. The
  // unique name cannot collide with a presentation the student has open.
  const copy = join(stagingDir, `revisio-${randomUUID()}.pptx`);
  await writeFile(copy, bytes);
  const result = await renderer.render(copy, imageDir);
  await rm(copy, { force: true });

  if (!result.ok) {
    throw new CourseError(
      result.error.code === "powerpoint-absent"
        ? `PowerPoint est introuvable : exportez « ${file} » en PDF et mettez le PDF à la place du .pptx dans le dossier du cours.`
        : `Échec de l'export des images de « ${file} » : ${result.error.message}`,
    );
  }
  if (result.value.length !== slides.length) {
    throw new CourseError(
      `Échec de l'export de « ${file} » : ${result.value.length} images pour ${slides.length} diapos.`,
    );
  }
  return result.value;
}

/** Puts the new preparation in place, keeping the previous one on failure. */
async function publish(stagingDir: string, targetDir: string): Promise<void> {
  const previousDir = `${stagingDir}-previous`;
  const hadPrevious = await rename(targetDir, previousDir).then(
    () => true,
    (error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return false;
      throw error;
    },
  );
  try {
    await rename(stagingDir, targetDir);
  } catch (error) {
    if (hadPrevious) await rename(previousDir, targetDir);
    throw error;
  }
  await rm(previousDir, { recursive: true, force: true });
}

/** Publishes the slides and their images in `work/<course-slug>/`. */
async function prepare(
  slug: string,
  { coursesDir, workDir, renderer, log }: GenerateContext,
): Promise<{ courseDir: string; documents: Document[] }> {
  const courseDir = await findCourse(coursesDir, slug);
  const documents = await readDocuments(courseDir);

  await mkdir(workDir, { recursive: true });
  const stagingDir = await mkdtemp(join(workDir, `.${slug}-`));
  try {
    const prepared = [];
    for (const [index, document] of documents.entries()) {
      log(`Préparation de « ${document.file} »…`);
      const imageDir = join(stagingDir, `document-${index + 1}`);
      const images = await document.writeImages(renderer, stagingDir, imageDir);
      prepared.push({
        file: document.file,
        slides: document.slides.map((slide, position) => ({
          ...slide,
          image: relative(stagingDir, images[position] as string)
            .split(sep)
            .join("/"),
        })),
      });
    }
    await writeFile(
      join(stagingDir, "slides.json"),
      `${JSON.stringify({ documents: prepared }, null, 2)}\n`,
    );
    await publish(stagingDir, join(workDir, slug));
  } finally {
    await rm(stagingDir, { recursive: true, force: true });
  }

  const count = documents.reduce((sum, item) => sum + item.slides.length, 0);
  log(`${count} diapos préparées dans work/${slug}/.`);
  return { courseDir, documents };
}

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
  // Nothing follows the split yet, so `--split-only` changes nothing for now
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
    showChapters(split.value, context.log);
    return 0;
  } catch (error) {
    if (error instanceof CourseError) context.logError(error.message);
    else context.logError(`Échec inattendu : ${String(error)}`);
    // No support is generated yet: only the split can fail
    await reportFailure(
      { course: slug, failedSupports: 0, splitFailed: splitting },
      context,
    );
    return 1;
  }
}
