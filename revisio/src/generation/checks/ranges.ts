import type { Course } from "../../format/course.ts";
import { originalName } from "./match.ts";

/** A chapter of one document as `revisio.json` gives it. */
export type GivenRange = {
  title: string;
  firstSlide: number;
  lastSlide: number;
};

type AppliedRange = Course["ranges"][number];

export type RangeChanges =
  | {
      ok: true;
      /** Applied ranges, under the file names `revisio.json` now uses. */
      applied: AppliedRange[];
      /** File names whose ranges were added, moved or removed. */
      changed: Set<string>;
    }
  | { ok: false; unknownFile: string };

const bounds = (ranges: { firstSlide: number; lastSlide: number }[]) =>
  ranges
    .map(({ firstSlide, lastSlide }) => `${firstSlide}-${lastSlide}`)
    .sort()
    .join();

/**
 * Compares the ranges of `revisio.json`, by file name, with those already
 * applied. An unchanged entry may name a file that is gone or renamed.
 */
export function compareRanges(
  given: Map<string, GivenRange[]>,
  course: Course,
  present: Set<string>,
  renames: Map<string, string>,
  shelved: Map<string, string>,
): RangeChanges {
  const ranges = course.ranges.map((range) => ({
    ...range,
    document: shelved.get(range.document) ?? range.document,
  }));
  const of = (file: string) =>
    ranges.filter((range) => range.document === file);
  // Where the chapter of a range is, when its file name is not a frozen one
  const holder = (chapter: string) => {
    const file = course.chapters.find((item) => item.id === chapter)?.document;
    return file && (shelved.get(file) ?? renames.get(file) ?? file);
  };
  // `revisio.json` may follow a renamed file without changing its ranges
  const applied = ranges.map((range) => {
    const renamed = renames.get(range.document) ?? holder(range.chapter);
    const follows =
      renamed !== undefined &&
      !given.has(range.document) &&
      of(renamed).length === 0 &&
      bounds(given.get(renamed) ?? []) === bounds(of(range.document));
    return follows ? { ...range, document: renamed } : range;
  });

  const appliedTo = (file: string) =>
    applied.filter((range) => range.document === file);
  const isShelved = (file: string) => originalName(file) !== file;
  // An entry left as it was may still describe a gone document of that name
  const describesGone = (file: string) =>
    appliedTo(file).length === 0 &&
    applied.some(
      ({ document }) =>
        isShelved(document) &&
        originalName(document) === file &&
        bounds(appliedTo(document)) === bounds(given.get(file) ?? []),
    );
  const changed = new Set(
    [...given.keys(), ...applied.map((range) => range.document)].filter(
      (file) =>
        !isShelved(file) &&
        !describesGone(file) &&
        bounds(given.get(file) ?? []) !== bounds(appliedTo(file)),
    ),
  );
  const known = new Set(
    [
      ...course.documents,
      ...course.ranges.map((r) => ({ file: r.document })),
    ].map((item) => item.file),
  );
  for (const [file, ranges] of given) {
    if (present.has(file)) continue;
    // Once the split is frozen, an entry without ranges may keep a former name
    const unknown =
      !known.has(file) && (ranges.length > 0 || course.documents.length === 0);
    if (unknown || (changed.has(file) && ranges.length > 0)) {
      return { ok: false, unknownFile: file };
    }
  }
  return { ok: true, applied, changed };
}
