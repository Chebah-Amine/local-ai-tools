import { parse } from "node:path";
import katex from "katex";
import {
  type Block,
  isRectangular,
  type Source,
} from "../../format/element.ts";
import {
  type Citation,
  NOTES_FORMAT_VERSION,
  type Notes,
  type NotesAnswer,
} from "../../format/notes.ts";
import { slugify } from "../slug.ts";

export type StudentNotes = { file: string; text: string };

/** What the elements of one chapter may cite. */
export type ChapterSources = {
  document: string;
  slides: { id: string; position: number; text: string; notes: string }[];
  studentNotes: StudentNotes[];
};

/** An element as Claude writes it: sources cite slide positions. */
export type AnswerElement = NotesAnswer["sections"][number]["elements"][number];

/** An element as published: numbered, sources cite slide identifiers. */
export type NotesElement = Notes["sections"][number]["elements"][number];

export type ElementCheck =
  { ok: true; value: NotesElement } | { ok: false; defects: string[] };

type Checked = { source: Source } | { defect: string };

const MIN_QUOTE_LENGTH = 3;

/** Spacing, case and apostrophe shape do not make a quote wrong. */
export function normalize(text: string): string {
  return text
    .normalize("NFC")
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function quoteDefect(
  quote: string,
  text: string,
  place: string,
): string | undefined {
  const wanted = normalize(quote);
  if (wanted.length < MIN_QUOTE_LENGTH) {
    return `citation de moins de ${MIN_QUOTE_LENGTH} caractères (${place}).`;
  }
  if (!normalize(text).includes(wanted)) return `citation absente de ${place}.`;
  return undefined;
}

function checkCitation(citation: Citation, chapter: ChapterSources): Checked {
  if (citation.location === "student-notes") {
    const { location, file, quote } = citation;
    const notes = chapter.studentNotes.find((item) => item.file === file);
    if (!notes) return { defect: `notes non rattachées : « ${file} ».` };
    const defect = quoteDefect(quote, notes.text, `notes/${file}`);
    if (defect) return { defect };
    return { source: { document: `notes/${file}`, location, quote } };
  }

  const { location, slide: position, quote, visual } = citation;
  const slide = chapter.slides.find((item) => item.position === position);
  if (!slide) return { defect: `diapo ${position} hors du chapitre.` };
  if (visual && location !== "slide") {
    return { defect: `« visual » hors d'une diapo (diapo ${position}).` };
  }
  if (quote === undefined && !visual) {
    return { defect: `citation manquante (diapo ${position}).` };
  }
  if (quote !== undefined) {
    const [text, place] =
      location === "slide"
        ? [slide.text, `la diapo ${position}`]
        : [slide.notes, `les notes de la diapo ${position}`];
    const defect = quoteDefect(quote, text, place);
    if (defect) return { defect };
  }
  return {
    source: {
      document: chapter.document,
      location,
      slide: slide.id,
      ...(quote !== undefined && { quote }),
      ...(visual && { visual }),
    },
  };
}

function formulaDefect(block: Block): string | undefined {
  if (block.kind !== "formula") return undefined;
  try {
    katex.renderToString(block.latex, {
      displayMode: true,
      output: "mathml",
      strict: "ignore",
    });
    return undefined;
  } catch (error) {
    return `formule refusée par KaTeX : ${(error as Error).message}`;
  }
}

/**
 * Checks sources, quotes and formula of one element, then numbers it and
 * replaces slide positions with slide identifiers.
 */
export function checkElement(
  id: string,
  element: AnswerElement,
  chapter: ChapterSources,
): ElementCheck {
  const defects: string[] = [];
  const formula = formulaDefect(element.block);
  if (formula) defects.push(formula);
  if (element.block.kind === "table" && !isRectangular(element.block)) {
    defects.push("tableau : une ligne n'a pas une cellule par en-tête.");
  }
  let value: NotesElement;
  if (element.nature === "complement") {
    value = { id, ...element };
  } else {
    const sources = element.sources.flatMap((citation) => {
      const checked = checkCitation(citation, chapter);
      if ("source" in checked) return [checked.source];
      defects.push(checked.defect);
      return [];
    });
    value = { id, ...element, sources };
  }
  return defects.length > 0 ? { ok: false, defects } : { ok: true, value };
}

/**
 * The notes made of the elements kept, without the sections left empty;
 * nothing when no element is left.
 */
export function assembleNotes(
  sections: { title: string; elements: NotesElement[] }[],
): Notes | undefined {
  const kept = sections.filter((section) => section.elements.length > 0);
  return kept.length > 0
    ? { formatVersion: NOTES_FORMAT_VERSION, sections: kept }
    : undefined;
}

/**
 * The student's notes of one chapter. A file named after a chapter belongs to
 * it alone, one named after a document to its chapters, any other to all.
 */
export function notesFor(
  chapter: { id: string; document: string },
  course: { chapters: { id: string }[]; documents: { file: string }[] },
  files: StudentNotes[],
): StudentNotes[] {
  const documentName = (file: string) => slugify(parse(file).name);
  return files.filter(({ file }) => {
    const name = documentName(file);
    if (course.chapters.some((item) => item.id === name)) {
      return name === chapter.id;
    }
    if (course.documents.some((item) => documentName(item.file) === name)) {
      return documentName(chapter.document) === name;
    }
    return true;
  });
}
