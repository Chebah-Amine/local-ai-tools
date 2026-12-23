import { readFile } from "node:fs/promises";
import { z } from "zod";
import type { ClaudeCall } from "../../format/status.ts";
import type { Slide } from "../adapters/pptx.ts";
import type { Run } from "../checks/align.ts";
import {
  findCutDefects,
  type Range,
  type SplitDocument,
} from "../checks/chapters.ts";
import { findPlacementDefects } from "../checks/placement.ts";
import type { Config } from "../config.ts";
import type { ClaudeClient } from "../ports.ts";
import { type Failure, splitFailed } from "./files.ts";

export type AskContext = {
  claude: ClaudeClient;
  config: Config;
  /** `work/<course-slug>`, the only folder Claude can read. */
  workDir: string;
  documents: { file: string; slides: Slide[] }[];
  log: (message: string) => void;
  /** Records each call as soon as it is made. */
  onCall: (call: ClaudeCall) => Promise<void>;
};

const detectionPrompt = new URL(
  "../../../prompts/chapters.md",
  import.meta.url,
);
const placementPrompt = new URL(
  "../../../prompts/chapters-added.md",
  import.meta.url,
);
// How much of each slide's text Claude receives
const EXCERPT_LENGTH = 200;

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

const placementSchema = z.strictObject({
  parts: z.array(
    z.strictObject({
      run: z.int(),
      firstSlide: z.int(),
      chapter: z.string().optional(),
      title: z.string().optional(),
    }),
  ),
});

type Question<T> = {
  promptUrl: URL;
  request: object;
  schema: z.ZodType<T>;
  findDefects: (answer: T) => string[];
};

/** Asks Claude, and asks it to repair a refused answer. */
async function askWithRepairs<T>(
  { claude, config, workDir, log, onCall }: AskContext,
  { promptUrl, request, schema, findDefects }: Question<T>,
): Promise<{ ok: true; value: T } | Failure> {
  const systemPrompt = await readFile(promptUrl, "utf8");
  let repair = {};
  for (let attempt = 0; ; attempt++) {
    const result = await claude.ask({
      step: "chapters",
      support: "course",
      cwd: workDir,
      systemPrompt,
      input: JSON.stringify({ ...request, ...repair }),
      schema,
      settings: {
        ...config.steps.chapters,
        maxTurns: config.claude.maxTurns,
        timeoutMs: config.claude.timeoutMinutes * 60_000,
      },
    });
    await onCall(result.call);
    if (!result.ok) return splitFailed(result.error.message);

    const defects = findDefects(result.value);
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

const excerpt = ({ position, title, text }: Slide) => ({
  position,
  title,
  text: text.slice(0, EXCERPT_LENGTH),
});

/** Asks Claude to split whole documents into chapters. */
export function detectChapters(
  context: AskContext,
  language: string,
  sent: SplitDocument[],
  imposed: Range[],
) {
  context.log("Découpage : Claude propose les chapitres…");
  return askWithRepairs(context, {
    promptUrl: detectionPrompt,
    request: {
      language,
      documents: sent.map(({ number, file }) => ({
        document: number,
        file,
        slides: context.documents[number - 1]?.slides.map(excerpt),
      })),
      imposedChapters: imposed.filter((range) =>
        sent.some((item) => item.number === range.document),
      ),
    },
    schema: proposalSchema,
    findDefects: ({ chapters }) => findCutDefects(chapters, sent, imposed),
  });
}

/** Asks Claude where the slides added at the edge of chapters go. */
export function placeAddedSlides(
  context: AskContext,
  language: string,
  runs: Run[],
) {
  context.log("Découpage : Claude place les diapos ajoutées…");
  const candidates = ({ previous, next, empty }: Run) =>
    [
      { place: "previous", draft: previous },
      { place: "next", draft: next },
      ...empty.map((draft) => ({ place: "empty", draft })),
    ].flatMap(({ place, draft }) =>
      draft ? [{ chapter: draft.id, title: draft.title, place }] : [],
    );
  return askWithRepairs(context, {
    promptUrl: placementPrompt,
    request: {
      language,
      runs: runs.map((run) => ({
        run: run.run,
        document: run.document.number,
        file: run.document.file,
        slides: run.slides.map(({ position }) =>
          excerpt(
            context.documents[run.document.number - 1]?.slides[
              position - 1
            ] as Slide,
          ),
        ),
        candidates: candidates(run),
      })),
    },
    schema: placementSchema,
    findDefects: ({ parts }) =>
      findPlacementDefects(
        parts,
        runs.map(({ run, slides, previous, next, empty }) => ({
          run,
          positions: slides.map((slide) => slide.position),
          previous: previous?.id,
          next: next?.id,
          empty: empty.map((draft) => draft.id as string),
        })),
      ),
  });
}
