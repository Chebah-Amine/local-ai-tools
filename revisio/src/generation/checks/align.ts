import type { Course } from "../../format/course.ts";
import { slideIds } from "./chapters.ts";
import {
  commonSlides,
  matchDocuments,
  type Present,
  shelvedName,
} from "./match.ts";

/** A chapter while the split is rebuilt. */
export type Draft = {
  /** Absent for a new chapter. */
  id?: string;
  title: string;
  document: string;
  /** Slides of the frozen chapter, or those it had when it was retired. */
  members: string[];
};

export type DraftSlide = {
  id: string;
  position: number;
  fingerprint: string;
  chapter?: Draft;
};

export type DraftDocument = {
  /** From 1, in the order of the course. */
  number: number;
  file: string;
  slides: DraftSlide[];
  /** No chapter of the frozen split is in it: it has to be split. */
  isNew: boolean;
};

export type Removed = Course["documents"][number]["removed"][number] & {
  document: string;
};

export type Alignment = {
  documents: DraftDocument[];
  /** Every chapter of the frozen split, with or without slides. */
  chapters: Draft[];
  removed: Map<string, Removed>;
  /** Frozen file name to present file name. */
  renames: Map<string, string>;
  /** Frozen file name to the name its gone document is kept under. */
  shelved: Map<string, string>;
};

/** Added slides that follow each other, to be placed by Claude. */
export type Run = {
  run: number;
  document: DraftDocument;
  slides: DraftSlide[];
  previous: Draft | undefined;
  next: Draft | undefined;
  /** Chapters of the document that have no slide. */
  empty: Draft[];
};

/**
 * The present slides each frozen document keeps. A gone document whose file name
 * is now taken keeps what is left of that file when it is most of its slides,
 * else it is shelved under another name.
 */
function keptSlides(
  course: Course,
  documents: DraftDocument[],
  renames: Map<string, string>,
) {
  const kept = new Map<string, [number, DraftSlide][]>();
  const claimed = new Set<DraftSlide>();
  const shelved = new Map<string, string>();
  const names = new Set(
    [...course.documents.map((item) => item.file)].concat(
      course.chapters.map((chapter) => chapter.document),
      course.ranges.map((range) => range.document),
    ),
  );
  const claim = (file: string, slides: DraftSlide[]) => {
    const frozen = course.documents.find((item) => item.file === file);
    const pairs = commonSlides(
      frozen?.slides.map((slide) => slide.fingerprint) ?? [],
      slides.map((slide) => slide.fingerprint),
    ).map(([before, after]): [number, DraftSlide] => [
      before,
      slides[after] as DraftSlide,
    ]);
    return { pairs, total: frozen?.slides.length ?? 0 };
  };
  const keep = (file: string, pairs: [number, DraftSlide][]) => {
    kept.set(file, pairs);
    for (const [, slide] of pairs) claimed.add(slide);
  };

  for (const [from, to] of renames) {
    const target = documents.find((item) => item.file === to);
    keep(from, claim(from, target?.slides ?? []).pairs);
  }
  for (const { file } of course.documents) {
    const namesake = documents.find((item) => item.file === file);
    if (renames.has(file) || !namesake) continue;
    const free = namesake.slides.filter((slide) => !claimed.has(slide));
    const { pairs, total } = claim(file, free);
    if (pairs.length * 2 > total) keep(file, pairs);
    else shelved.set(file, shelvedName(file, names));
  }
  // A gone document taken in by a file that another one is matched to
  for (const { file } of course.documents) {
    if (renames.has(file) || documents.some((item) => item.file === file)) {
      continue;
    }
    for (const target of documents) {
      const free = target.slides.filter((slide) => !claimed.has(slide));
      const { pairs, total } = claim(file, free);
      if (pairs.length * 2 > total) {
        keep(file, pairs);
        break;
      }
    }
  }
  return { kept, shelved };
}

/** Gives a retired chapter its slides back when all of them follow each other. */
function restore(
  draft: Draft,
  documents: DraftDocument[],
  removed: Map<string, Removed>,
): void {
  const members = draft.members.map((id) => removed.get(id));
  // A slide that left another chapter since was moved there: it stays gone
  if (
    members.length === 0 ||
    !members.every((item) => item?.chapter === draft.id)
  ) {
    return;
  }
  const own = (item: DraftDocument) => Number(item.file === draft.document);
  for (const document of [...documents].sort((a, b) => own(b) - own(a))) {
    const start = document.slides.findIndex((_, first) =>
      members.every((member, offset) => {
        const slide = document.slides[first + offset];
        return (
          slide !== undefined &&
          !slide.chapter &&
          slide.fingerprint === member?.fingerprint
        );
      }),
    );
    if (start < 0) continue;
    (members as Removed[]).forEach((member, offset) => {
      const slide = document.slides[start + offset] as DraftSlide;
      slide.id = member.id;
      slide.chapter = draft;
      removed.delete(member.id);
    });
    draft.document = document.file;
    return;
  }
}

/**
 * Carries the frozen split over to the present slides: an unchanged slide keeps
 * its identifier and its chapter, an added one has no chapter yet.
 */
export function align(course: Course, present: Present[]): Alignment {
  const renames = matchDocuments(course, present);
  const documents: DraftDocument[] = present.map(({ file, slides }, index) => ({
    number: index + 1,
    file,
    isNew: false,
    slides: slides.map(({ position, fingerprint }) => ({
      id: "",
      position,
      fingerprint,
    })),
  }));
  const { kept: keptBy, shelved } = keptSlides(course, documents, renames);
  const rename = (file: string) =>
    renames.get(file) ?? shelved.get(file) ?? file;
  const drafts = new Map(
    course.chapters.map((chapter) => [
      chapter.id,
      {
        id: chapter.id,
        title: chapter.title,
        document: rename(chapter.document),
        members:
          chapter.slides.length > 0 ? chapter.slides : chapter.lastSlides,
      },
    ]),
  );
  const owners = new Map(
    course.chapters.flatMap((chapter) =>
      chapter.slides.map((slide) => [slide, chapter.id] as const),
    ),
  );
  const removed = new Map<string, Removed>(
    course.documents.flatMap((document) =>
      document.removed.map((slide) => [
        slide.id,
        { ...slide, document: rename(document.file) },
      ]),
    ),
  );

  for (const frozen of course.documents) {
    const kept = new Set<number>();
    for (const [before, slide] of keptBy.get(frozen.file) ?? []) {
      slide.id = frozen.slides[before]?.id as string;
      slide.chapter = drafts.get(owners.get(slide.id) ?? "");
      kept.add(before);
    }
    frozen.slides.forEach((slide, index) => {
      const chapter = owners.get(slide.id);
      if (!kept.has(index) && chapter) {
        const document = rename(frozen.file);
        removed.set(slide.id, { ...slide, chapter, document });
      }
    });
  }

  const owned = () =>
    new Set(
      documents.flatMap((item) => item.slides.map((slide) => slide.chapter)),
    );
  const kept = owned();
  const emptied = [...drafts.values()].filter((draft) => !kept.has(draft));
  // The longest first, so that a short chapter does not take part of a long one
  emptied.sort((a, b) => b.members.length - a.members.length);
  for (const draft of emptied) restore(draft, documents, removed);

  const split = new Set(
    course.chapters.map((chapter) => rename(chapter.document)),
  );
  const matched = new Set(renames.values());
  for (const document of documents) {
    document.isNew =
      !(matched.has(document.file) && split.has(document.file)) &&
      document.slides.every((slide) => !slide.chapter);
  }

  const added = documents.flatMap((item) =>
    item.slides.filter((slide) => !slide.id),
  );
  const ids = slideIds(
    added.map((slide) => slide.fingerprint),
    [
      ...removed.keys(),
      ...course.documents.flatMap((item) => item.slides.map(({ id }) => id)),
      // Slides a chapter took back are in neither of the above
      ...documents.flatMap((item) => item.slides.map(({ id }) => id)),
    ],
  );
  added.forEach((slide, index) => {
    slide.id = ids[index] as string;
  });

  const chapters = [...drafts.values()];
  return { documents, chapters, removed, renames, shelved };
}

/**
 * Puts the added slides that are inside a chapter in it, and returns the other
 * runs of added slides.
 */
export function addedRuns(
  { documents, chapters }: Alignment,
  skipped: Set<string>,
): Run[] {
  const used = new Set(
    documents.flatMap((item) => item.slides.map((slide) => slide.chapter)),
  );
  const runs: Run[] = [];
  for (const document of documents) {
    if (skipped.has(document.file)) continue;
    const { slides } = document;
    for (let start = 0; start < slides.length; start++) {
      if (slides[start]?.chapter) continue;
      let end = start;
      while (end < slides.length && !slides[end]?.chapter) end++;
      const added = slides.slice(start, end);
      const previous = slides[start - 1]?.chapter;
      const next = slides[end]?.chapter;
      if (previous && previous === next) {
        for (const slide of added) slide.chapter = previous;
      } else {
        const empty = chapters.filter(
          (draft) => draft.document === document.file && !used.has(draft),
        );
        const run = runs.length + 1;
        runs.push({ run, document, slides: added, previous, next, empty });
      }
      start = end;
    }
  }
  return runs;
}
