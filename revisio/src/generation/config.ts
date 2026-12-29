import { readFile } from "node:fs/promises";
import { z } from "zod";

const step = z.strictObject({
  // An alias, never a dated model identifier
  model: z.string().min(1),
  effort: z.enum(["low", "medium", "high", "xhigh", "max"]),
});

const configSchema = z.strictObject({
  claude: z.strictObject({
    maxTurns: z.int().positive(),
    timeoutMinutes: z.number().positive(),
    /** Full path of `claude.exe`; found on the `PATH` when absent. */
    executable: z.string().min(1).optional(),
  }),
  maxRepairs: z.int().nonnegative(),
  /** At most this many diagrams per chapter. */
  maxDiagrams: z.int().positive().default(3),
  /** At most this many questions per chapter. */
  maxQuestions: z.int().positive().default(18),
  /** At most this many cards per chapter. */
  maxCards: z.int().positive().default(36),
  /** How many chapters are generated at the same time. */
  concurrency: z.int().positive(),
  steps: z.strictObject({
    chapters: step,
    notes: step,
    review: step,
    diagrams: step,
    diagramsReview: step,
    quiz: step,
    quizReview: step,
    cards: step,
    cardsReview: step,
  }),
});

export type Config = z.infer<typeof configSchema>;

/** Reads `revisio.config.json`; throws when it is missing or invalid. */
export async function loadConfig(path: string | URL): Promise<Config> {
  const content = await readFile(path, "utf8");
  // Windows editors may start a file with a byte order mark
  return configSchema.parse(JSON.parse(content.replace(/^\uFEFF/, "")));
}
