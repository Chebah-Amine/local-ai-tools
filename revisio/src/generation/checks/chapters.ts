import { slugify } from "../slug.ts";

/** A document to split, numbered from 1 in the order of the course. */
export type SplitDocument = {
  number: number;
  file: string;
  slideCount: number;
};

/** A chapter whose slides `revisio.json` fixes. */
export type Range = {
  document: number;
  title: string;
  firstSlide: number;
  lastSlide: number;
};

export type Cut = { document: number; firstSlide: number; title: string };

const MAX_ID_LENGTH = 60;

/** Defects of the ranges written by the student. */
export function findRangeDefects(
  ranges: Range[],
  documents: SplitDocument[],
): string[] {
  return documents.flatMap(({ number, file, slideCount }) => {
    let previousEnd = 0;
    return ranges
      .filter((range) => range.document === number)
      .sort((a, b) => a.firstSlide - b.firstSlide)
      .flatMap(({ firstSlide, lastSlide }) => {
        const name = `« ${file} », plage ${firstSlide}-${lastSlide}`;
        if (
          firstSlide < 1 ||
          lastSlide > slideCount ||
          firstSlide > lastSlide
        ) {
          return [`${name} : hors des diapos 1 à ${slideCount}.`];
        }
        const overlaps = firstSlide <= previousEnd;
        previousEnd = Math.max(previousEnd, lastSlide);
        return overlaps ? [`${name} : chevauche une autre plage.`] : [];
      });
  });
}

/** Whether the ranges of a document leave none of its slides to split. */
export function isFullyRanged(
  { number, slideCount }: SplitDocument,
  ranges: Range[],
): boolean {
  const covered = ranges
    .filter((range) => range.document === number)
    .reduce((sum, range) => sum + range.lastSlide - range.firstSlide + 1, 0);
  return covered === slideCount;
}

/** Defects of the cuts that Claude proposes for the documents it was sent. */
export function findCutDefects(
  cuts: Cut[],
  documents: SplitDocument[],
  ranges: Range[],
): string[] {
  const unknown = [...new Set(cuts.map((cut) => cut.document))]
    .filter((number) => !documents.some((item) => item.number === number))
    .map((number) => `Document ${number} : inconnu.`);

  return unknown.concat(
    documents.flatMap(({ number, slideCount }) => {
      const own = cuts.filter((cut) => cut.document === number);
      const name = `Document ${number}`;
      if (own.length === 0) return [`${name} : aucun chapitre.`];

      const defects: string[] = [];
      let previous = 0;
      for (const { firstSlide, title } of own) {
        if (firstSlide < 1 || firstSlide > slideCount) {
          defects.push(`${name} : la diapo ${firstSlide} n'existe pas.`);
        } else if (firstSlide <= previous) {
          defects.push(
            `${name} : la coupure à la diapo ${firstSlide} n'est pas croissante.`,
          );
        }
        if (!title.trim()) {
          defects.push(`${name}, diapo ${firstSlide} : titre vide.`);
        }
        previous = firstSlide;
      }

      const starts = new Set(own.map((cut) => cut.firstSlide));
      if (!starts.has(1)) {
        defects.push(`${name} : la diapo 1 n'est dans aucun chapitre.`);
      }
      for (const range of ranges.filter((item) => item.document === number)) {
        const { firstSlide, lastSlide } = range;
        const imposed = `${name} : la plage imposée ${firstSlide}-${lastSlide}`;
        if (!starts.has(firstSlide)) {
          defects.push(`${imposed} doit commencer un chapitre.`);
        }
        if (
          own.some(
            (c) => c.firstSlide > firstSlide && c.firstSlide <= lastSlide,
          )
        ) {
          defects.push(`${imposed} est coupée.`);
        }
        if (lastSlide < slideCount && !starts.has(lastSlide + 1)) {
          defects.push(
            `${imposed} est étendue : un chapitre doit commencer à la diapo ${lastSlide + 1}.`,
          );
        }
      }
      return defects;
    }),
  );
}

/**
 * The chapters of the whole course, in order, from checked cuts and from the
 * ranges, which give their exact slides and title.
 */
export function toRanges(
  documents: SplitDocument[],
  cuts: Cut[],
  ranges: Range[],
): Range[] {
  return documents.flatMap(({ number, slideCount }) => {
    const imposed = ranges.filter((range) => range.document === number);
    const own = cuts.filter((cut) => cut.document === number);
    const proposed = own.map(({ firstSlide, title }, index) => ({
      document: number,
      title: title.trim(),
      firstSlide,
      lastSlide: (own[index + 1]?.firstSlide ?? slideCount + 1) - 1,
    }));
    return [
      ...imposed,
      ...proposed.filter(
        (chapter) =>
          !imposed.some((range) => range.firstSlide === chapter.firstSlide),
      ),
    ].sort((a, b) => a.firstSlide - b.firstSlide);
  });
}

/** Returns a function that suffixes `-2`, `-3`… to an identifier already given. */
function uniqueIds(reserved: Iterable<string>): (base: string) => string {
  const given = new Set(reserved);
  return (base) => {
    let id = base;
    for (let suffix = 2; given.has(id); suffix++) id = `${base}-${suffix}`;
    given.add(id);
    return id;
  };
}

/** One identifier per chapter title, independent of its position. */
export function chapterIds(
  titles: string[],
  reserved: Iterable<string> = [],
): string[] {
  const unique = uniqueIds(reserved);
  return titles.map((title) =>
    unique(
      slugify(title).slice(0, MAX_ID_LENGTH).replace(/-$/, "") || "chapitre",
    ),
  );
}

/** One identifier per slide fingerprint, independent of its position. */
export function slideIds(
  fingerprints: string[],
  reserved: Iterable<string> = [],
): string[] {
  const unique = uniqueIds(reserved);
  return fingerprints.map((fingerprint) =>
    unique(`slide-${fingerprint.slice(0, 12)}`),
  );
}
