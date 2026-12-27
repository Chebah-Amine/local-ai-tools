import {
  type Chapter,
  type Course,
  courseSchema,
  idSchema,
} from "../../format/course.ts";
import type { Block, Source } from "../../format/element.ts";
import { type Notes, notesSchema } from "../../format/notes.ts";
import {
  type Fetch,
  isReadable,
  orderedChapters,
  read,
  readSupport,
  type SupportState,
} from "../library.ts";

/** An element ready to display: its sources are the labels the student reads. */
export type SheetElement = { id: string; block: Block } & (
  | { nature: "course"; sources: string[] }
  | { nature: "complement" }
  | {
      nature: "correction";
      statement: string;
      sources: string[];
      reason: string;
    }
);

export type Sheet = {
  sections: { title: string; elements: SheetElement[] }[];
  /** Elements removed from this version; unknown after a failed update. */
  removals: number | "unknown";
};

/** Ranks, from 0 in the ordered chapter list, give the chapters their colour. */
export type NextChapter = { id: string; title: string; rank: number };

export type ChapterView = {
  courseTitle: string;
  title: string;
  /** The course file its slide positions belong to. */
  document: string;
  state: SupportState;
  rank: number;
  /** The following chapter, only when a sheet with one to show has it too. */
  next?: NextChapter;
  /** Absent when there is no readable version to show. */
  sheet?: Sheet;
};

/** Slide identifiers are unique in a course, whatever the file is now named. */
function slidePlaces(course: Course): Map<string, string> {
  const places = new Map<string, string>();
  for (const { removed } of course.documents) {
    for (const { id, position } of removed) {
      places.set(id, `diapo ${position} (retirée du cours)`);
    }
  }
  for (const { slides } of course.documents) {
    for (const { id, position } of slides) places.set(id, `diapo ${position}`);
  }
  return places;
}

function sourceLabel(
  { document, location, slide }: Source,
  places: Map<string, string>,
): string {
  if (location === "student-notes") {
    return `notes de l'étudiant (${document.replace(/^notes\//, "")})`;
  }
  const place = places.get(slide ?? "");
  if (!place) return "diapo introuvable";
  return location === "slide" ? place : `notes de la ${place}`;
}

function sheetSections(notes: Notes, course: Course): Sheet["sections"] {
  const places = slidePlaces(course);
  // Two quotes of one place make one label
  const labels = (sources: Source[]) => [
    ...new Set(sources.map((source) => sourceLabel(source, places))),
  ];
  return notes.sections.map(({ title, elements }) => ({
    title,
    elements: elements.map((element) =>
      element.nature === "complement"
        ? element
        : { ...element, sources: labels(element.sources) },
    ),
  }));
}

/** The chapter that follows, if it has a sheet. Never fails the page. */
async function nextWithSheet(
  fetch: Fetch,
  slug: string,
  chapter: Chapter | undefined,
  rank: number,
): Promise<NextChapter | undefined> {
  if (!chapter) return undefined;
  try {
    const { state, data } = await readSupport(
      fetch,
      `${slug}/${chapter.id}`,
      "notes",
      notesSchema,
      "?optional",
    );
    if (!data || !isReadable(state)) return undefined;
    return { id: chapter.id, title: chapter.title, rank };
  } catch {
    return undefined;
  }
}

/**
 * The sheet of one chapter, `undefined` when the course has no such chapter, or
 * `"unreadable"` when `course.json` cannot tell.
 * Throws if the server cannot answer.
 */
export async function loadChapter(
  fetch: Fetch,
  slug: string,
  chapterId: string,
): Promise<ChapterView | "unreadable" | undefined> {
  // The address is typed by hand: it must not name another file
  if (!idSchema.safeParse(slug).success) return undefined;
  const course = await read(fetch, `${slug}/course.json`, courseSchema);
  if (course.kind === "invalid") return "unreadable";
  if (course.kind === "absent") return undefined;
  const chapters = orderedChapters(course.value);
  const rank = chapters.findIndex(({ id }) => id === chapterId);
  const chapter = chapters[rank];
  if (!chapter) return undefined;
  const { state, status, data } = await readSupport(
    fetch,
    `${slug}/${chapter.id}`,
    "notes",
    notesSchema,
  );
  const view = {
    courseTitle: course.value.title,
    title: chapter.title,
    document: chapter.document,
    state,
    rank,
  };
  if (!data || !isReadable(state)) return view;
  const next = await nextWithSheet(fetch, slug, chapters[rank + 1], rank + 1);
  return {
    ...view,
    ...(next && { next }),
    sheet: {
      sections: sheetSections(data, course.value),
      // The last attempt counted the removals of a version it did not publish
      removals: state === "ready" ? (status?.removals ?? 0) : "unknown",
    },
  };
}
