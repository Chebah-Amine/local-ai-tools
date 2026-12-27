import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect } from "vitest";
import { courseSchema } from "../../src/format/course.ts";
import { courseStatusSchema } from "../../src/format/status.ts";
import {
  type GenerateContext,
  generate,
} from "../../src/generation/generate.ts";
import {
  type Answer,
  fakeClaude,
  fakeCodeVersion,
  testConfig,
} from "./claude.ts";
import { fakeDiagramRenderer } from "./diagram-renderer.ts";
import { buildPptx, type DeckOptions, fakeRenderer } from "./pptx.ts";

let root: string;
export let logs: string[];
export let errors: string[];
export let claude: ReturnType<typeof fakeClaude>;
let context: GenerateContext;

export const folder = () => join(context.coursesDir, "Mon cours");

export async function addFile(file: string, content: Uint8Array | string) {
  await mkdir(folder(), { recursive: true });
  await writeFile(join(folder(), file), content);
}

/** A presentation with one slide per letter. */
export const deck = (letters: string, options?: DeckOptions) =>
  buildPptx(
    [...letters].map((letter) => ({
      title: letter,
      body: [`Texte ${letter}`],
    })),
    options,
  );
export const book = (letters: string, file = "Livre 1.pptx") =>
  addFile(file, deck(letters));
export const removeFile = (file: string) => rm(join(folder(), file));

export const settings = (
  file: string,
  ...chapters: [string, number, number][]
) =>
  addFile(
    "revisio.json",
    JSON.stringify({
      documents: [
        {
          file,
          chapters: chapters.map(([title, firstSlide, lastSlide]) => ({
            title,
            firstSlide,
            lastSlide,
          })),
        },
      ],
    }),
  );

export const cuts = (
  ...items: [firstSlide: number, title: string, document?: number][]
): Answer => ({
  value: {
    chapters: items.map(([firstSlide, title, document = 1]) => ({
      document,
      firstSlide,
      title,
    })),
  },
});

export type Part = {
  run: number;
  firstSlide: number;
  chapter?: string;
  title?: string;
};
export const parts = (...items: Part[]): Answer => ({
  value: { parts: items },
});

export const answerWith = (...answers: Answer[]) => {
  claude = fakeClaude(...answers);
  context = { ...context, claude };
};

export const run = (...options: string[]) => {
  logs.length = 0;
  errors.length = 0;
  return generate(["mon-cours", "--split-only", ...options], context);
};

export const contentFile = (file: string) =>
  join(context.contentDir, "mon-cours", file);
export const rawCourse = () => readFile(contentFile("course.json"), "utf8");
export const readCourse = async () =>
  courseSchema.parse(JSON.parse(await rawCourse()));
export const readStatus = async () =>
  courseStatusSchema.parse(
    JSON.parse(await readFile(contentFile("course.status.json"), "utf8")),
  );
export const request = (index: number) =>
  JSON.parse(claude.requests[index]?.input ?? "");

/** Identifier, document and slide positions of each chapter. */
export async function chapters() {
  const course = await readCourse();
  return course.chapters.map((chapter) => {
    const slides = course.documents.find(
      (item) => item.file === chapter.document,
    )?.slides;
    return [
      chapter.id,
      chapter.document,
      chapter.slides.map(
        (id) => slides?.find((slide) => slide.id === id)?.position,
      ),
    ];
  });
}

export const slideIdsOf = async (chapter: string) =>
  (await readCourse()).chapters.find((item) => item.id === chapter)?.slides;

/** Splits « ABCDEF » into `un` (ABC) and `deux` (DEF), with one call. */
export async function firstSplit() {
  await book("ABCDEF");
  answerWith(cuts([1, "Un"], [4, "Deux"]));
  expect(await run()).toBe(0);
  claude.requests.length = 0;
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "revisio-changes-"));
  logs = [];
  errors = [];
  claude = fakeClaude();
  context = {
    coursesDir: join(root, "cours"),
    workDir: join(root, "work"),
    contentDir: join(root, "content"),
    claude,
    config: testConfig,
    renderer: fakeRenderer,
    diagramRenderer: fakeDiagramRenderer(),
    codeVersion: fakeCodeVersion,
    notifier: { notify: async () => ({ ok: true }) },
    log: (message) => logs.push(message),
    logError: (message) => errors.push(message),
  };
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

export const F = "Livre 1.pptx";
