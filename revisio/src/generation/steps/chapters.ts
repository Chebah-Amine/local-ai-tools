import { join } from "node:path";
import {
  type Chapter,
  COURSE_FORMAT_VERSION,
  type Course,
  courseSchema,
} from "../../format/course.ts";
import {
  type CourseStatus,
  courseStatusSchema,
  STATUS_FORMAT_VERSION,
} from "../../format/status.ts";
import type { Slide } from "../adapters/pptx.ts";
import type { Config } from "../config.ts";
import type { ClaudeClient } from "../ports.ts";
import { type Failure, readJson, splitFailed, writeJson } from "./files.ts";
import { readSettings } from "./settings.ts";
import { changedDocuments, updateSplit } from "./update.ts";

export type SplitInput = {
  slug: string;
  /** `cours/<folder>`, only read. */
  courseDir: string;
  folderName: string;
  /** `work/<course-slug>`, the only folder Claude can read. */
  workDir: string;
  /** `content/<course-slug>`. */
  contentDir: string;
  documents: { file: string; slides: Slide[] }[];
  /** Splits the whole course again. */
  resplit: boolean;
  claude: ClaudeClient;
  config: Config;
  log: (message: string) => void;
};

export type SplitResult = { ok: true; value: Course } | Failure;

/** First and last position of the slides of a chapter that has some. */
export function chapterSlides(
  course: Course,
  chapter: Chapter,
): { first: number; last: number } {
  const slides =
    course.documents.find((item) => item.file === chapter.document)?.slides ??
    [];
  const positions = slides
    .filter((slide) => chapter.slides.includes(slide.id))
    .map((slide) => slide.position);
  return { first: Math.min(...positions), last: Math.max(...positions) };
}

/**
 * Splits a course into chapters, then keeps the split frozen while its files
 * change. Writes `course.json` and `course.status.json`, which keeps every call
 * to Claude.
 */
export async function splitCourse(input: SplitInput): Promise<SplitResult> {
  const { slug, contentDir, documents, resplit } = input;
  const coursePath = join(contentDir, "course.json");
  const statusPath = join(contentDir, "course.status.json");
  const previous = await readJson(statusPath, courseStatusSchema);
  // Left as it is: overwriting it would lose the tokens already counted
  if (!previous.ok) {
    return splitFailed(
      `course.status.json illisible : ${previous.error.message}`,
    );
  }
  const calls = [...(previous.value?.calls ?? [])];
  const firstCall = calls.length;
  let fullSplitStart = previous.value?.fullSplitStart;
  let resplitStart = previous.value?.resplitStart;

  const writeStatus = async (
    state: CourseStatus["state"],
    pendingDocuments: string[],
    reason?: string,
  ) => {
    const status: CourseStatus = {
      formatVersion: STATUS_FORMAT_VERSION,
      state,
      ...(reason !== undefined && { reason }),
      pendingDocuments,
      calls,
      ...(fullSplitStart !== undefined && { fullSplitStart }),
      ...(resplitStart !== undefined && { resplitStart }),
    };
    if (JSON.stringify(status) !== JSON.stringify(previous.value)) {
      await writeJson(statusPath, status);
    }
  };
  let pending = documents.map((item) => item.file);
  const fail = async (reason: string) => {
    await writeStatus("failed", pending, reason);
    return splitFailed(reason);
  };

  const frozen = await readJson(coursePath, courseSchema);
  if (!frozen.ok)
    return fail(`course.json illisible : ${frozen.error.message}`);
  const course = frozen.value;
  if (course && !resplit) pending = changedDocuments(course, documents);
  // Kept until a full split succeeds, so that its failed attempts count
  if (course && resplit) resplitStart ??= firstCall;

  const settings = await readSettings(input.courseDir, input.folderName);
  if (!settings.ok) return fail(settings.error.message);

  const updated = await updateSplit(
    input,
    course ?? {
      formatVersion: COURSE_FORMAT_VERSION,
      slug,
      title: settings.value.title,
      language: settings.value.language,
      documents: [],
      chapters: [],
      ranges: [],
    },
    settings.value,
    {
      ...input,
      onCall: async (call) => {
        calls.push(call);
        // Kept at once, so that an interrupted run does not lose the count
        await writeStatus("failed", pending, "Découpage interrompu.");
      },
    },
    (files) => {
      pending = files;
    },
  );
  if (!updated.ok) return fail(updated.error.message);

  if (JSON.stringify(updated.value) !== JSON.stringify(course)) {
    await writeJson(coursePath, updated.value);
  }
  // A first split counts from the start, with the attempts that failed
  if (resplit && course) {
    fullSplitStart = resplitStart;
    resplitStart = undefined;
  }
  await writeStatus("ready", []);
  return updated;
}
