import type { z } from "zod";
import { cardsSchema } from "../format/cards.ts";
import { catalogSchema } from "../format/catalog.ts";
import { type Chapter, type Course, courseSchema } from "../format/course.ts";
import { diagramsSchema, notesHash } from "../format/diagrams.ts";
import { isCitable, type Notes, notesSchema } from "../format/notes.ts";
import { quizSchema } from "../format/quiz.ts";
import {
  courseStatusSchema,
  type SupportStatus,
  supportStatusSchema,
} from "../format/status.ts";
import type { Support } from "../format/supports.ts";

export type Fetch = (url: string) => Promise<Response>;

export type SupportState =
  "to-generate" | "ready" | "failed" | "update-failed" | "to-regenerate";

export type ChapterView = {
  id: string;
  title: string;
  supports: { support: Support; state: SupportState }[];
};

export type CourseView = {
  slug: string;
  title: string;
  splitFailed: boolean;
  /** A file of the course itself cannot be read. */
  toRegenerate: boolean;
  chapters: ChapterView[];
};

type Read<T> =
  { kind: "absent" } | { kind: "invalid" } | { kind: "valid"; value: T };

export async function read<T>(
  fetch: Fetch,
  path: string,
  schema: z.ZodType<T>,
): Promise<Read<T>> {
  const response = await fetch(`/content/${path}`);
  // An unread body keeps the request open; `text` also drops the byte order
  // mark that Windows editors may write
  const body = await response.text();
  // 204 is the absence of an `?optional` file
  if (response.status === 204 || response.status === 404) {
    return { kind: "absent" };
  }
  if (!response.ok) return { kind: "invalid" };
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    return { kind: "invalid" };
  }
  const result = schema.safeParse(data);
  return result.success
    ? { kind: "valid", value: result.data }
    : { kind: "invalid" };
}

function stateOf(
  status: Read<SupportStatus>,
  data: Read<unknown>,
): SupportState {
  if (status.kind === "invalid" || data.kind === "invalid") {
    return "to-regenerate";
  }
  if (status.kind === "absent") return "to-generate";
  const hasData = data.kind === "valid";
  if (status.value.state === "ready") {
    return hasData ? "ready" : "to-generate";
  }
  return hasData ? "update-failed" : "failed";
}

/** The state of one support of a chapter, with the files that could be read. */
export async function readSupport<T>(
  fetch: Fetch,
  folder: string,
  support: Support,
  schema: z.ZodType<T>,
  query: "" | "?optional" = "",
): Promise<{ state: SupportState; status?: SupportStatus; data?: T }> {
  const [status, data] = await Promise.all([
    read(
      fetch,
      `${folder}/${support}.status.json${query}`,
      supportStatusSchema,
    ),
    read(fetch, `${folder}/${support}.json${query}`, schema),
  ]);
  return {
    state: stateOf(status, data),
    ...(status.kind === "valid" && { status: status.value }),
    ...(data.kind === "valid" && { data: data.value }),
  };
}

/** Whether there is a version of a support to show. */
export const isReadable = (state: SupportState) =>
  state === "ready" || state === "update-failed";

/**
 * The state of a support derived from the sheet, with its data when it can be
 * shown beside the readable sheet `notes`. `undefined` when it cannot be asked
 * for: never fails the page.
 */
export async function readDerived<T extends { notes: string }>(
  fetch: Fetch,
  folder: string,
  support: Support,
  schema: z.ZodType<T>,
  notes: Notes | undefined,
): Promise<{ state: SupportState; data?: T } | undefined> {
  try {
    const { state, data } = await readSupport(
      fetch,
      folder,
      support,
      schema,
      // Many chapters have none: their absence is no error
      "?optional",
    );
    if (!data || state === "to-regenerate") return { state };
    // What comes from another version of the sheet is not shown
    if (!notes || data.notes !== (await notesHash(notes))) {
      return { state: "to-generate" };
    }
    return isReadable(state) ? { state, data } : { state };
  } catch {
    return undefined;
  }
}

async function chapterView(
  fetch: Fetch,
  slug: string,
  { id, title }: Chapter,
): Promise<ChapterView> {
  const folder = `${slug}/${id}`;
  const { state, data } = await readSupport(
    fetch,
    folder,
    "notes",
    notesSchema,
  );
  const readable = isReadable(state) ? data : undefined;
  // A sheet of complements alone has no quiz nor cards to tell about
  const citable = !readable || isCitable(readable);
  const [diagrams, quiz, cards] = await Promise.all([
    readDerived(fetch, folder, "diagrams", diagramsSchema, readable),
    citable
      ? readDerived(fetch, folder, "quiz", quizSchema, readable)
      : undefined,
    citable
      ? readDerived(fetch, folder, "cards", cardsSchema, readable)
      : undefined,
  ]);
  return {
    id,
    title,
    supports: [
      { support: "notes", state },
      ...(diagrams
        ? [{ support: "diagrams" as const, state: diagrams.state }]
        : []),
      ...(quiz ? [{ support: "quiz" as const, state: quiz.state }] : []),
      ...(cards ? [{ support: "cards" as const, state: cards.state }] : []),
    ],
  };
}

/** Chapters that have slides, in the order of the documents then of the slides. */
export function orderedChapters(course: Course): Chapter[] {
  const rank = ({ document, slides }: Chapter): [number, number] => {
    const index = course.documents.findIndex((item) => item.file === document);
    const positions = course.documents[index]?.slides
      .filter((slide) => slides.includes(slide.id))
      .map((slide) => slide.position);
    return [index, Math.min(...(positions ?? []))];
  };
  return course.chapters
    .filter((chapter) => chapter.slides.length > 0)
    .sort((left, right) => {
      const [leftDocument, leftSlide] = rank(left);
      const [rightDocument, rightSlide] = rank(right);
      return leftDocument - rightDocument || leftSlide - rightSlide;
    });
}

async function loadCourse(fetch: Fetch, slug: string): Promise<CourseView> {
  const [course, status] = await Promise.all([
    read(fetch, `${slug}/course.json`, courseSchema),
    read(fetch, `${slug}/course.status.json`, courseStatusSchema),
  ]);
  const chapters = course.kind === "valid" ? orderedChapters(course.value) : [];
  return {
    slug,
    title: course.kind === "valid" ? course.value.title : slug,
    splitFailed: status.kind === "valid" && status.value.state === "failed",
    toRegenerate: course.kind === "invalid" || status.kind === "invalid",
    chapters: await Promise.all(
      chapters.map((chapter) => chapterView(fetch, slug, chapter)),
    ),
  };
}

/** Every course of `content/`, by title. Throws if the server cannot answer. */
export async function loadLibrary(fetch: Fetch): Promise<CourseView[]> {
  const catalog = await read(fetch, "index.json", catalogSchema);
  if (catalog.kind !== "valid") {
    throw new Error("The server gave no course list");
  }
  const courses = await Promise.all(
    catalog.value.courses.map((slug) => loadCourse(fetch, slug)),
  );
  return courses.sort((left, right) =>
    left.title.localeCompare(right.title, "fr", { numeric: true }),
  );
}
