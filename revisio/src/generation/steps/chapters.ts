import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { z } from "zod";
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
import {
  chapterIds,
  findCutDefects,
  findRangeDefects,
  isFullyRanged,
  type Range,
  type SplitDocument,
  slideIds,
  toRanges,
} from "../checks/chapters.ts";
import type { Config } from "../config.ts";
import type { ClaudeClient } from "../ports.ts";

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
  claude: ClaudeClient;
  config: Config;
  log: (message: string) => void;
};

export type SplitResult = { ok: true; value: Course } | Failure;

const promptUrl = new URL("../../../prompts/chapters.md", import.meta.url);
// How much of each slide's text the detection receives
const EXCERPT_LENGTH = 200;

const name = z.string().trim().min(1);
const settingsSchema = z.strictObject({
  title: name.optional(),
  language: name.optional(),
  documents: z
    .array(
      z.strictObject({
        file: z.string(),
        chapters: z
          .array(
            z.strictObject({
              title: name,
              firstSlide: z.int(),
              lastSlide: z.int(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
});

const proposalSchema = z.strictObject({
  chapters: z.array(
    z.strictObject({
      document: z.int(),
      firstSlide: z.int(),
      // An empty title is a defect to repair, not a schema violation
      title: z.string(),
    }),
  ),
});
type Proposal = z.infer<typeof proposalSchema>;

type Settings = { title: string; language: string; ranges: Range[] };

type Failure = {
  ok: false;
  error: { code: "invalid-file" | "split-failed"; message: string };
};

const invalidFile = (message: string): Failure => ({
  ok: false,
  error: { code: "invalid-file", message },
});

const splitFailed = (message: string): Failure => ({
  ok: false,
  error: { code: "split-failed", message },
});

type Read<T> = { ok: true; value: T | undefined } | Failure;

/** Reads an optional JSON file against its schema. */
async function readJson<T>(
  path: string,
  schema: z.ZodType<T>,
): Promise<Read<T>> {
  let content: string;
  try {
    content = await readFile(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { ok: true, value: undefined };
    }
    throw error;
  }
  let data: unknown;
  try {
    // Windows editors may start a file with a byte order mark
    data = JSON.parse(content.replace(/^\uFEFF/, ""));
  } catch (error) {
    return invalidFile(`JSON invalide : ${String(error)}`);
  }
  const result = schema.safeParse(data);
  return result.success
    ? { ok: true, value: result.data }
    : invalidFile(z.prettifyError(result.error));
}

async function writeJson(path: string, data: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, `${JSON.stringify(data, null, 2)}\n`);
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
  }
}

/** `revisio.json`, checked against the documents of the course. */
async function readSettings(
  { courseDir, folderName }: SplitInput,
  documents: SplitDocument[],
): Promise<{ ok: true; value: Settings } | Failure> {
  const invalid = (reason: string) =>
    invalidFile(`revisio.json invalide : ${reason}`);
  const read = await readJson(join(courseDir, "revisio.json"), settingsSchema);
  if (!read.ok) return invalid(read.error.message);

  const { title, language, documents: entries = [] } = read.value ?? {};
  const ranges: Range[] = [];
  const seen = new Set<string>();
  for (const { file, chapters = [] } of entries) {
    const document = documents.find((item) => item.file === file);
    if (!document) return invalid(`fichier inconnu « ${file} ».`);
    if (seen.has(file)) return invalid(`« ${file} » est donné deux fois.`);
    seen.add(file);
    ranges.push(
      ...chapters.map((range) => ({ document: document.number, ...range })),
    );
  }
  const defects = findRangeDefects(ranges, documents);
  if (defects.length > 0) return invalid(defects.join(" "));

  return {
    ok: true,
    value: {
      title: title ?? folderName,
      language: language ?? "fr",
      ranges,
    },
  };
}

/** Documents whose slides differ from those the split was made on. */
function changedDocuments(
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

/** First and last position of the slides of a chapter. */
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
 * The frozen split with the current titles and language. `moved` names the
 * documents whose ranges no longer match a chapter.
 */
function applySettings(
  course: Course,
  settings: Settings,
  documents: SplitDocument[],
): { course: Course; moved: string[] } {
  const chapters = course.chapters.map((chapter) => ({ ...chapter }));
  const moved = new Set<string>();
  for (const range of settings.ranges) {
    const file = documents[range.document - 1]?.file as string;
    const match = chapters.find((chapter) => {
      if (chapter.document !== file) return false;
      const { first, last } = chapterSlides(course, chapter);
      return first === range.firstSlide && last === range.lastSlide;
    });
    if (match) match.title = range.title;
    else moved.add(file);
  }
  const { title, language } = settings;
  return {
    course: { ...course, title, language, chapters },
    moved: [...moved],
  };
}

function buildCourse(
  { slug, documents }: SplitInput,
  { title, language }: Settings,
  ranges: Range[],
): Course {
  const ids = slideIds(
    documents.flatMap((item) => item.slides.map((slide) => slide.fingerprint)),
  );
  let next = 0;
  const identified = documents.map(({ file, slides }) => ({
    file,
    slides: slides.map(({ position, fingerprint }) => ({
      id: ids[next++] as string,
      position,
      fingerprint,
    })),
  }));
  const names = chapterIds(ranges.map((range) => range.title));
  return {
    formatVersion: COURSE_FORMAT_VERSION,
    slug,
    title,
    language,
    documents: identified,
    chapters: ranges.map((range, index) => {
      const document = identified[range.document - 1];
      return {
        id: names[index] as string,
        title: range.title,
        document: document?.file as string,
        slides: (document?.slides ?? [])
          .slice(range.firstSlide - 1, range.lastSlide)
          .map((slide) => slide.id),
      };
    }),
  };
}

function detectionInput(
  { documents }: SplitInput,
  { language, ranges }: Settings,
  sent: SplitDocument[],
) {
  return {
    language,
    documents: sent.map(({ number, file }) => ({
      document: number,
      file,
      slides: documents[number - 1]?.slides.map(
        ({ position, title, text }) => ({
          position,
          title,
          text: text.slice(0, EXCERPT_LENGTH),
        }),
      ),
    })),
    imposedChapters: ranges.filter((range) =>
      sent.some((item) => item.number === range.document),
    ),
  };
}

/**
 * Asks Claude to split the documents, and to repair a refused answer. `onCall`
 * records each call as soon as it is made.
 */
async function detect(
  input: SplitInput,
  settings: Settings,
  sent: SplitDocument[],
  onCall: (call: CourseStatus["calls"][number]) => Promise<void>,
): Promise<{ ok: true; value: Proposal } | Failure> {
  const { claude, config, workDir, log } = input;
  const systemPrompt = await readFile(promptUrl, "utf8");
  const request = detectionInput(input, settings, sent);
  let repair = {};

  log("Découpage : Claude propose les chapitres…");
  for (let attempt = 0; ; attempt++) {
    const result = await claude.ask({
      step: "chapters",
      support: "course",
      cwd: workDir,
      systemPrompt,
      input: JSON.stringify({ ...request, ...repair }),
      schema: proposalSchema,
      settings: {
        ...config.steps.chapters,
        maxTurns: config.claude.maxTurns,
        timeoutMs: config.claude.timeoutMinutes * 60_000,
      },
    });
    await onCall(result.call);
    if (!result.ok) return splitFailed(result.error.message);

    const defects = findCutDefects(
      result.value.chapters,
      sent,
      settings.ranges,
    );
    if (defects.length === 0) return { ok: true, value: result.value };
    if (attempt === config.maxRepairs) {
      return splitFailed(
        `Découpage refusé après ${attempt} réparations : ${defects.join(" ")}`,
      );
    }
    log("Découpage : réponse refusée, réparation demandée à Claude…");
    repair = { refusedAnswer: result.value, defects };
  }
}

/**
 * Splits a course into chapters once, then reads the frozen split again. Writes
 * `course.json` and `course.status.json`, which keeps every call to Claude.
 */
export async function splitCourse(input: SplitInput): Promise<SplitResult> {
  const { slug, contentDir, documents } = input;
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
    };
    if (JSON.stringify(status) !== JSON.stringify(previous.value)) {
      await writeJson(statusPath, status);
    }
  };
  const allFiles = documents.map((item) => item.file);
  const fail = async (reason: string, pending = allFiles) => {
    await writeStatus("failed", pending, reason);
    return splitFailed(reason);
  };

  const frozen = await readJson(coursePath, courseSchema);
  if (!frozen.ok)
    return fail(`course.json illisible : ${frozen.error.message}`);
  const course = frozen.value;
  const changed = course && changedDocuments(course, documents);

  const numbered = documents.map(({ file, slides }, index) => ({
    number: index + 1,
    file,
    slideCount: slides.length,
  }));
  const settings = await readSettings(input, numbered);
  if (!settings.ok) return fail(settings.error.message, changed);

  const stale = `supprimez content/${slug}/ pour redécouper.`;
  if (course) {
    if (changed?.length) {
      return fail(
        `Les diapos ont changé depuis le découpage : ${stale}`,
        changed,
      );
    }
    const updated = applySettings(course, settings.value, numbered);
    if (updated.moved.length > 0) {
      return fail(
        `Les plages de revisio.json ont changé depuis le découpage : ${stale}`,
        updated.moved,
      );
    }
    if (JSON.stringify(updated.course) !== JSON.stringify(course)) {
      await writeJson(coursePath, updated.course);
    }
    await writeStatus("ready", []);
    return { ok: true, value: updated.course };
  }

  const { ranges } = settings.value;
  const sent = numbered.filter((item) => !isFullyRanged(item, ranges));
  let proposal: Proposal = { chapters: [] };
  if (sent.length > 0) {
    const detected = await detect(input, settings.value, sent, async (call) => {
      calls.push(call);
      // Kept at once, so that an interrupted run does not lose the count
      await writeStatus("failed", allFiles, "Découpage interrompu.");
    });
    if (!detected.ok) return fail(detected.error.message);
    proposal = detected.value;
  }

  const split = buildCourse(
    input,
    settings.value,
    toRanges(numbered, proposal.chapters, ranges),
  );
  await writeJson(coursePath, split);
  await writeStatus("ready", []);
  return { ok: true, value: split };
}
