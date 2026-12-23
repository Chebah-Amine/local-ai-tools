import { type Course, courseSchema, idSchema } from "../../format/course.ts";
import type { Block, Source } from "../../format/element.ts";
import { type Notes, notesSchema } from "../../format/notes.ts";
import {
  type Fetch,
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

export type ChapterView = {
  courseTitle: string;
  title: string;
  /** The course file its slide positions belong to. */
  document: string;
  state: SupportState;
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
  const chapter = course.value.chapters.find(
    ({ id, slides }) => id === chapterId && slides.length > 0,
  );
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
  };
  if (!data || (state !== "ready" && state !== "update-failed")) return view;
  return {
    ...view,
    sheet: {
      sections: sheetSections(data, course.value),
      // The last attempt counted the removals of a version it did not publish
      removals: state === "ready" ? (status?.removals ?? 0) : "unknown",
    },
  };
}
