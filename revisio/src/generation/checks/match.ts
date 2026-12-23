import type { Course } from "../../format/course.ts";

/** A document as it is now in the course folder. */
export type Present = {
  file: string;
  slides: { position: number; fingerprint: string }[];
};

type CourseDocument = Course["documents"][number];

/** Name of a gone document whose file name another document now has. */
export function shelvedName(file: string, taken: Set<string>): string {
  let name = `${file} (retiré)`;
  for (let n = 2; taken.has(name); n++) name = `${file} (retiré ${n})`;
  return name;
}

/** The file name a shelved document had. */
export const originalName = (name: string) =>
  name.replace(/ \(retiré(?: \d+)?\)$/, "");

/** Index pairs of a longest common subsequence. */
export function commonSlides(a: string[], b: string[]): [number, number][] {
  const lengths = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  const length = (i: number, j: number) => lengths[i]?.[j] ?? 0;
  for (let i = a.length - 1; i >= 0; i--) {
    const row = lengths[i] as number[];
    for (let j = b.length - 1; j >= 0; j--) {
      row[j] =
        a[i] === b[j]
          ? length(i + 1, j + 1) + 1
          : Math.max(length(i + 1, j), length(i, j + 1));
    }
  }
  const pairs: [number, number][] = [];
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] === b[j]) pairs.push([i++, j++]);
    else if (length(i + 1, j) >= length(i, j + 1)) i++;
    else j++;
  }
  return pairs;
}

/** Fingerprints that identify a frozen document, gone or not. */
function reference(course: Course, document: CourseDocument): string[] {
  if (document.slides.length > 0) {
    return document.slides.map((slide) => slide.fingerprint);
  }
  const last = new Set(
    course.chapters
      .filter((chapter) => chapter.document === document.file)
      .flatMap((chapter) => chapter.lastSlides),
  );
  return document.removed
    .filter((slide) => last.has(slide.id))
    .sort((a, b) => a.position - b.position)
    .map((slide) => slide.fingerprint);
}

/**
 * Which present file each frozen document became: the one that shares more than
 * half of its slides, whatever its name, else the one with the same name.
 */
export function matchDocuments(
  course: Course,
  present: Present[],
): Map<string, string> {
  const candidates = course.documents.flatMap((document) => {
    const known = reference(course, document);
    return present.flatMap(({ file, slides }) => {
      const shared = commonSlides(
        known,
        slides.map((slide) => slide.fingerprint),
      ).length;
      return shared * 2 > known.length
        ? [{ from: document.file, to: file, shared }]
        : [];
    });
  });
  candidates.sort(
    (a, b) =>
      b.shared - a.shared || Number(b.from === b.to) - Number(a.from === a.to),
  );
  for (const { file } of course.documents) {
    if (present.some((item) => item.file === file)) {
      candidates.push({ from: file, to: file, shared: 0 });
    }
  }
  const matches = new Map<string, string>();
  const taken = new Set<string>();
  for (const { from, to } of candidates) {
    if (matches.has(from) || taken.has(to)) continue;
    matches.set(from, to);
    taken.add(to);
  }
  return matches;
}
