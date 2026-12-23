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
import { join, relative, sep } from "node:path";
import { readPdf } from "./adapters/pdf.ts";
import { readPresentation, type Slide } from "./adapters/pptx.ts";
import type { Notifier, SlideRenderer } from "./ports.ts";

export type GenerateContext = {
  coursesDir: string;
  workDir: string;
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

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replaceAll("œ", "oe")
    .replaceAll("æ", "ae")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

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

async function prepare(
  slug: string,
  { coursesDir, workDir, renderer, log }: GenerateContext,
): Promise<void> {
  const documents = await readDocuments(await findCourse(coursesDir, slug));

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
  const [argument, ...extra] = args;
  const slug = slugify(argument ?? "");
  if (!slug || extra.length > 0) {
    context.logError("Usage : npm run generate -- <course-slug>");
    return 1;
  }
  try {
    await prepare(slug, context);
    return 0;
  } catch (error) {
    if (error instanceof CourseError) context.logError(error.message);
    else context.logError(`Échec inattendu : ${String(error)}`);
    // Only the preparation exists so far: no support nor split can fail yet
    await reportFailure(
      { course: slug, failedSupports: 0, splitFailed: false },
      context,
    );
    return 1;
  }
}
