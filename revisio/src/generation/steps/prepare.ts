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
import { readPdf } from "../adapters/pdf.ts";
import {
  readPresentation,
  type Slide,
  withoutExternalLinks,
} from "../adapters/pptx.ts";
import type { SlideRenderer } from "../ports.ts";
import { slugify } from "../slug.ts";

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

/** A slide with the path of its image, relative to `work/<course-slug>`. */
export type PreparedDocument = {
  file: string;
  slides: (Slide & { image: string })[];
};

export type PrepareInput = {
  coursesDir: string;
  workDir: string;
  renderer: SlideRenderer;
  log: (message: string) => void;
};

/** An expected failure, whose message is meant for the student. */
export class CourseError extends Error {}

// Course material that would otherwise be left out without a word
const UNSUPPORTED = /\.(ppt|pps|ppsx|pptm|odp|key|doc|docx)$/i;
const naturalOrder = new Intl.Collator("fr", { numeric: true });

/** The folder of a course; fails when none or several match the slug. */
export async function findCourse(
  coursesDir: string,
  slug: string,
): Promise<string> {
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

async function readDocuments(
  courseDir: string,
  log: PrepareInput["log"],
): Promise<Document[]> {
  const names = (await readdir(courseDir, { withFileTypes: true }))
    // Lock file that PowerPoint leaves beside an open presentation
    .filter((entry) => entry.isFile() && !entry.name.startsWith("~$"))
    .map((entry) => entry.name)
    .sort(naturalOrder.compare);
  for (const name of names.filter((item) => UNSUPPORTED.test(item))) {
    log(`Fichier ignoré, ni .pptx ni .pdf : « ${name} ».`);
  }
  const files = names.filter((name) => /\.(pptx|pdf)$/i.test(name));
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
  let safe: Uint8Array;
  try {
    safe = withoutExternalLinks(bytes);
  } catch (error) {
    throw new CourseError(
      `Fichier illisible : « ${file} » (${String(error)}).`,
    );
  }
  await writeFile(copy, safe);
  const result = await renderer.render(copy, imageDir);
  // A PowerPoint stopped by the timeout may still hold the copy
  await rm(copy, { force: true }).catch(() => {});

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
export async function prepare(
  slug: string,
  { coursesDir, workDir, renderer, log }: PrepareInput,
): Promise<{ courseDir: string; documents: PreparedDocument[] }> {
  const courseDir = await findCourse(coursesDir, slug);
  const documents = await readDocuments(courseDir, log);

  await mkdir(workDir, { recursive: true });
  const stagingDir = await mkdtemp(join(workDir, `.${slug}-`));
  const prepared: PreparedDocument[] = [];
  try {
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
  return { courseDir, documents: prepared };
}
