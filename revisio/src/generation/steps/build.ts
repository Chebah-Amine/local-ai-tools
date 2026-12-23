import {
  type Chapter,
  COURSE_FORMAT_VERSION,
  type Course,
  courseSchema,
} from "../../format/course.ts";
import type { Alignment, Draft, Run } from "../checks/align.ts";
import { chapterIds, type Range } from "../checks/chapters.ts";
import { matchByOverlap, type Part } from "../checks/placement.ts";

/** Gives each run of added slides the chapters Claude chose. */
export function applyPlacement(
  { chapters }: Alignment,
  runs: Run[],
  parts: Part[],
): void {
  for (const { run, document, slides } of runs) {
    let draft: Draft | undefined;
    for (const slide of slides) {
      const part = parts.find(
        (item) => item.run === run && item.firstSlide === slide.position,
      );
      if (part) {
        draft = chapters.find((item) => item.id === part.chapter) ?? {
          title: (part.title as string).trim(),
          document: document.file,
          members: [],
        };
        draft.document = document.file;
      }
      slide.chapter = draft as Draft;
    }
  }
}

/**
 * Replaces the chapters of the documents split again, which take back the
 * identifiers of the former chapters. Returns the chapter of each range given.
 */
export function applySplit(
  { documents, chapters }: Alignment,
  split: Set<string>,
  cuts: Range[],
): (range: Range) => Draft {
  const targets = documents.filter((item) => split.has(item.file));
  const former = chapters.filter(
    (draft) =>
      split.has(draft.document) ||
      targets.some((item) =>
        item.slides.some((slide) => slide.chapter === draft),
      ),
  );
  const proposed = cuts.map((cut) => {
    const document = documents[cut.document - 1];
    const slides =
      document?.slides.slice(cut.firstSlide - 1, cut.lastSlide) ?? [];
    return { cut, slides, ids: slides.map((slide) => slide.id) };
  });
  const matches = matchByOverlap(
    proposed.map(({ ids }) => ({ slides: ids })),
    former,
  );

  const drafts = new Map<string, Draft>();
  const key = ({ document, firstSlide }: Range) => `${document}:${firstSlide}`;
  proposed.forEach(({ cut, slides }, index) => {
    const file = documents[cut.document - 1]?.file as string;
    const draft = matches.get(index) ?? {
      title: cut.title,
      document: file,
      members: [],
    };
    draft.title = cut.title;
    draft.document = file;
    for (const slide of slides) slide.chapter = draft;
    drafts.set(key(cut), draft);
  });
  return (range) => drafts.get(key(range)) as Draft;
}

/** Gives an identifier to each new chapter, never one already given. */
export function nameChapters({ documents, chapters }: Alignment): void {
  const added = [
    ...new Set(
      documents.flatMap((item) =>
        item.slides.map((slide) => slide.chapter as Draft),
      ),
    ),
  ].filter((draft) => !draft.id);
  const ids = chapterIds(
    added.map((draft) => draft.title),
    chapters.flatMap((draft) => draft.id ?? []),
  );
  added.forEach((draft, index) => {
    draft.id = ids[index] as string;
  });
}

/**
 * The course of an alignment whose slides all have a named chapter: present
 * documents and chapters first, in order, then what is gone.
 */
export function buildCourse(
  { documents, chapters, removed }: Alignment,
  header: Pick<Course, "slug" | "title" | "language">,
  ranges: Course["ranges"],
): Course {
  const active = new Map<Draft, Chapter>();
  for (const { file, slides } of documents) {
    for (const slide of slides) {
      const draft = slide.chapter as Draft;
      const chapter = active.get(draft) ?? {
        id: draft.id as string,
        title: draft.title,
        document: file,
        slides: [],
        lastSlides: [],
      };
      chapter.slides.push(slide.id);
      active.set(draft, chapter);
    }
  }
  const retired = chapters
    .filter((draft) => !active.has(draft))
    .map((draft) => ({
      id: draft.id as string,
      title: draft.title,
      document: draft.document,
      slides: [],
      lastSlides: draft.members,
    }));

  const gone = [...removed.values()];
  const files = new Set([
    ...documents.map((item) => item.file),
    ...gone.map((slide) => slide.document),
    ...retired.map((chapter) => chapter.document),
  ]);
  return courseSchema.parse({
    formatVersion: COURSE_FORMAT_VERSION,
    ...header,
    documents: [...files].map((file) => ({
      file,
      slides:
        documents
          .find((item) => item.file === file)
          ?.slides.map(({ id, position, fingerprint }) => ({
            id,
            position,
            fingerprint,
          })) ?? [],
      removed: gone
        .filter((slide) => slide.document === file)
        .map(({ document: _, ...slide }) => slide),
    })),
    chapters: [...active.values(), ...retired],
    ranges,
  });
}
