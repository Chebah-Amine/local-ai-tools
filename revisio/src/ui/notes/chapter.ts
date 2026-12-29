import { type Cards, cardsSchema } from "../../format/cards.ts";
import {
  type Chapter,
  type Course,
  courseSchema,
  idSchema,
} from "../../format/course.ts";
import {
  type DiagramHue,
  type Diagrams,
  diagramsSchema,
  wrapDiagram,
} from "../../format/diagrams.ts";
import type { Block, Source } from "../../format/element.ts";
import { isCitable, type Notes, notesSchema } from "../../format/notes.ts";
import { type Quiz, quizSchema } from "../../format/quiz.ts";
import {
  type Fetch,
  isReadable,
  orderedChapters,
  read,
  readDerived,
  readSupport,
  type SupportState,
} from "../library.ts";
import { dataHash } from "../progress.ts";
import { hueNumber } from "../screens/hue.ts";

/** A diagram ready to display, its two themes as image addresses. */
export type SheetDiagram = {
  id: string;
  title: string;
  alt: string;
  /** Labels of the sources of the cited elements. */
  sources: string[];
  /** Whether it cites a correction. */
  correction: boolean;
  light: string;
  dark: string;
};

/** An element ready to display: its sources are the labels the student reads. */
export type SheetElement = {
  id: string;
  block: Block;
  /** The diagrams whose last cited element this is. */
  diagrams?: SheetDiagram[];
} & (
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

/** A question ready to display, with what its cited elements tell. */
export type SheetQuestion = {
  statement: string;
  choices: string[];
  /** 0-based index of the right choice. */
  answer: number;
  explanation: string;
  /** Labels of the sources of the cited elements. */
  sources: string[];
  /** Whether it cites a correction. */
  correction: boolean;
};

/** The hash of the data tells the stored answers of another quiz apart. */
export type SheetQuiz = { hash: string; questions: SheetQuestion[] };

/** A card ready to display, with what its cited elements tell. */
export type SheetCard = {
  front: string;
  back: string;
  /** Labels of the sources of the cited elements. */
  sources: string[];
  /** Whether it cites a correction. */
  correction: boolean;
};

/** The hash of the data tells the stored judgments of other cards apart. */
export type SheetCards = { hash: string; cards: SheetCard[] };

/** Ranks, from 0 in the ordered chapter list, give the chapters their colour. */
export type NextChapter = { id: string; title: string; rank: number };

export type ChapterView = {
  courseTitle: string;
  title: string;
  /** The course file its slide positions belong to. */
  document: string;
  state: SupportState;
  /** Absent when they cannot be asked for. */
  diagramsState?: SupportState;
  /** Absent when it cannot be asked for, or with complements alone. */
  quizState?: SupportState;
  /** Absent when there is no quiz of this sheet to show. */
  quiz?: SheetQuiz;
  /** Absent when they cannot be asked for, or with complements alone. */
  cardsState?: SupportState;
  /** Absent when there are no cards of this sheet to show. */
  cards?: SheetCards;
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

/** What cited elements say of their origin; a complement has no source. */
function origin(elements: SheetElement[]) {
  const sourced = elements.filter((element) => element.nature !== "complement");
  return {
    sourced,
    sources: [...new Set(sourced.flatMap((element) => element.sources))],
    correction: sourced.some((element) => element.nature === "correction"),
  };
}

const imageUrl = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/**
 * Attaches each diagram to the last element it cites, in sheet order. One that
 * cites a complement or an unknown element, or cannot be drawn, is left out.
 */
function placeDiagrams(
  sections: Sheet["sections"],
  diagrams: Diagrams["diagrams"],
  hue: DiagramHue,
): void {
  const elements = sections.flatMap((section) => section.elements);
  for (const { id, title, alt, svg, elements: cited } of diagrams) {
    const found = elements.filter((element) => cited.includes(element.id));
    const last = found.at(-1);
    const { sourced, sources, correction } = origin(found);
    if (!last || sourced.length !== new Set(cited).size) continue;
    try {
      const diagram: SheetDiagram = {
        id,
        title,
        alt,
        sources,
        correction,
        light: imageUrl(wrapDiagram(svg, hue, "light")),
        dark: imageUrl(wrapDiagram(svg, hue, "dark")),
      };
      last.diagrams = [...(last.diagrams ?? []), diagram];
    } catch {
      // The sheet is read without it
    }
  }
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

/** What the elements of the sheet that are cited by identifier tell. */
function cited(sections: Sheet["sections"], ids: string[]) {
  const elements = sections.flatMap((section) => section.elements);
  const { sources, correction } = origin(
    elements.filter((element) => ids.includes(element.id)),
  );
  return { sources, correction };
}

function sheetQuestions(
  sections: Sheet["sections"],
  questions: Quiz["questions"],
): SheetQuestion[] {
  return questions.map(
    ({ statement, choices, answer, explanation, elements }) => ({
      statement,
      choices,
      answer,
      explanation,
      ...cited(sections, elements),
    }),
  );
}

function sheetCards(
  sections: Sheet["sections"],
  cards: Cards["cards"],
): SheetCard[] {
  return cards.map(({ front, back, elements }) => ({
    front,
    back,
    ...cited(sections, elements),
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
    // The quiz address of a chapter without sheet logs no error
    "?optional",
  );
  const readable = data && isReadable(state) ? data : undefined;
  const folder = `${slug}/${chapter.id}`;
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
  const view = {
    courseTitle: course.value.title,
    title: chapter.title,
    document: chapter.document,
    state,
    ...(diagrams && { diagramsState: diagrams.state }),
    ...(quiz && { quizState: quiz.state }),
    ...(cards && { cardsState: cards.state }),
    rank,
  };
  if (!readable) return view;
  const sections = sheetSections(readable, course.value);
  placeDiagrams(sections, diagrams?.data?.diagrams ?? [], hueNumber(rank));
  const questions = quiz?.data && {
    hash: await dataHash(quiz.data),
    questions: sheetQuestions(sections, quiz.data.questions),
  };
  const deck = cards?.data && {
    hash: await dataHash(cards.data),
    cards: sheetCards(sections, cards.data.cards),
  };
  const next = await nextWithSheet(fetch, slug, chapters[rank + 1], rank + 1);
  return {
    ...view,
    ...(next && { next }),
    ...(questions && { quiz: questions }),
    ...(deck && { cards: deck }),
    sheet: {
      sections,
      // The last attempt counted the removals of a version it did not publish
      removals: state === "ready" ? (status?.removals ?? 0) : "unknown",
    },
  };
}
