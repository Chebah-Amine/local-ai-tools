import type { Course } from "../../format/course.ts";
import { addedRuns, align } from "../checks/align.ts";
import {
  findRangeDefects,
  isFullyRanged,
  type Range,
  toRanges,
} from "../checks/chapters.ts";
import type { Part } from "../checks/placement.ts";
import { compareRanges } from "../checks/ranges.ts";
import { type AskContext, detectChapters, placeAddedSlides } from "./ask.ts";
import {
  applyPlacement,
  applySplit,
  buildCourse,
  nameChapters,
} from "./build.ts";
import type { SplitInput, SplitResult } from "./chapters.ts";
import { invalidSettings, type Settings } from "./settings.ts";

/** Documents whose slides differ from those the split was made on. */
export function changedDocuments(
  course: Course,
  documents: SplitInput["documents"],
): string[] {
  const print = (slides: { fingerprint: string }[] | undefined) =>
    slides?.map((slide) => slide.fingerprint).join() ?? "";
  const files = new Set(
    [...course.documents, ...documents].map((item) => item.file),
  );
  return [...files].filter(
    (file) =>
      print(course.documents.find((item) => item.file === file)?.slides) !==
      print(documents.find((item) => item.file === file)?.slides),
  );
}

/**
 * Carries `frozen` over to the present slides and asks Claude only for what the
 * code cannot decide. `onPending` names the documents waiting for the split.
 */
export async function updateSplit(
  input: SplitInput,
  frozen: Course,
  settings: Settings,
  context: AskContext,
  onPending: (files: string[]) => void,
): Promise<SplitResult> {
  const { slug, documents, resplit } = input;
  const alignment = align(frozen, documents);
  const numbered = documents.map(({ file, slides }, index) => ({
    number: index + 1,
    file,
    slideCount: slides.length,
  }));
  const changes = compareRanges(
    settings.ranges,
    frozen,
    new Set(numbered.map((item) => item.file)),
    alignment.renames,
    alignment.shelved,
  );
  const unknownFile = (file: string) =>
    invalidSettings(`fichier inconnu « ${file} ».`);
  if (!changes.ok) return unknownFile(changes.unknownFile);
  const { applied, changed } = changes;
  // A full split applies every range: none can be left aside
  const absent = [...settings.ranges].find(
    ([file, ranges]) =>
      ranges.length > 0 && !numbered.some((item) => item.file === file),
  );
  if (resplit && absent) return unknownFile(absent[0]);

  // Where the chapter of a removed range now is
  const unranged = alignment.chapters.filter((draft) =>
    applied.some(
      (range) =>
        range.chapter === draft.id &&
        changed.has(range.document) &&
        !settings.ranges.get(range.document)?.length,
    ),
  );
  const split = new Set(
    alignment.documents
      .filter(
        (document) =>
          resplit ||
          document.isNew ||
          (changed.has(document.file) &&
            settings.ranges.get(document.file)?.length) ||
          unranged.some((draft) => draft.document === document.file),
      )
      .map((document) => document.file),
  );
  // Ranges already applied to a file are not applied to it again
  const imposedFiles = new Set(
    [...split].filter(
      (file) =>
        resplit ||
        changed.has(file) ||
        !applied.some((range) => range.document === file),
    ),
  );
  const imposed: Range[] = numbered
    .filter((item) => imposedFiles.has(item.file))
    .flatMap(({ number, file }) =>
      (settings.ranges.get(file) ?? []).map((range) => ({
        document: number,
        ...range,
      })),
    );
  const runs = addedRuns(alignment, split);
  onPending([
    ...new Set([
      ...changedDocuments(frozen, documents),
      ...split,
      ...runs.map((run) => run.document.file),
    ]),
  ]);
  const defects = findRangeDefects(imposed, numbered);
  if (defects.length > 0) return invalidSettings(defects.join(" "));

  let parts: Part[] = [];
  if (runs.length > 0) {
    const placed = await placeAddedSlides(context, settings.language, runs);
    if (!placed.ok) return placed;
    parts = placed.value.parts;
  }
  const targets = numbered.filter((item) => split.has(item.file));
  const sent = targets.filter((item) => !isFullyRanged(item, imposed));
  let cuts: Parameters<typeof toRanges>[1] = [];
  if (sent.length > 0) {
    const detected = await detectChapters(
      context,
      settings.language,
      sent,
      imposed,
    );
    if (!detected.ok) return detected;
    cuts = detected.value.chapters;
  }

  applyPlacement(alignment, runs, parts);
  const chapterOf = applySplit(
    alignment,
    split,
    toRanges(targets, cuts, imposed),
  );
  nameChapters(alignment);

  const kept = applied.filter(
    (range) =>
      !changed.has(range.document) && !imposedFiles.has(range.document),
  );
  for (const range of kept) {
    const title = settings.ranges
      .get(range.document)
      ?.find(
        (item) =>
          item.firstSlide === range.firstSlide &&
          item.lastSlide === range.lastSlide,
      )?.title;
    const draft = alignment.chapters.find((item) => item.id === range.chapter);
    if (draft && title) draft.title = title;
  }
  const ranges = kept.concat(
    imposed.map((range) => ({
      document: numbered[range.document - 1]?.file as string,
      firstSlide: range.firstSlide,
      lastSlide: range.lastSlide,
      chapter: chapterOf(range).id as string,
    })),
  );
  const { title, language } = settings;
  return {
    ok: true,
    value: buildCourse(alignment, { slug, title, language }, ranges),
  };
}
