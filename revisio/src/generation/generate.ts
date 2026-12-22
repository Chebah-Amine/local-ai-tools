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
import { readPresentation, type Slide } from "./adapters/pptx.ts";
import type { SlideRenderer } from "./ports.ts";

export type GenerateContext = {
  coursesDir: string;
  workDir: string;
  renderer: SlideRenderer;
  log: (message: string) => void;
  logError: (message: string) => void;
};

type Document = { file: string; bytes: Uint8Array; slides: Slide[] };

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

async function readDocuments(courseDir: string): Promise<Document[]> {
  const files = (await readdir(courseDir, { withFileTypes: true }))
    .filter(
      (entry) =>
        entry.isFile() &&
        entry.name.toLowerCase().endsWith(".pptx") &&
        // Lock file that PowerPoint leaves beside an open presentation
        !entry.name.startsWith("~$"),
    )
    .map((entry) => entry.name)
    .sort(naturalOrder.compare);
  if (files.length === 0) {
    throw new CourseError("Ce cours ne contient aucun fichier .pptx.");
  }

  const documents: Document[] = [];
  for (const file of files) {
    const bytes = await readFile(join(courseDir, file));
    const result = readPresentation(bytes);
    if (!result.ok) {
      throw new CourseError(
        `Fichier illisible : « ${file} » (${result.error.message}).`,
      );
    }
    documents.push({ file, bytes, slides: result.value });
  }
  return documents;
}

async function renderDocument(
  renderer: SlideRenderer,
  { file, bytes, slides }: Document,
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
        ? `PowerPoint est introuvable : exportez « ${file} » en PDF et placez le PDF dans le dossier du cours.`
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
      const images = await renderDocument(
        renderer,
        document,
        stagingDir,
        imageDir,
      );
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
    return 1;
  }
}
