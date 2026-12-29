import { copyFile, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import type { Chapter } from "../../format/course.ts";
import type { Notes } from "../../format/notes.ts";
import type { NotesInput } from "./notes.ts";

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
export async function prepareRequest(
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
export function slideFingerprints(chapter: Chapter, { course }: NotesInput) {
  const frozen = course.documents.find(
    (item) => item.file === chapter.document,
  );
  return (frozen?.slides ?? [])
    .filter(({ id }) => chapter.slides.includes(id))
    .sort((a, b) => a.position - b.position)
    .map(({ fingerprint }) => fingerprint);
}
