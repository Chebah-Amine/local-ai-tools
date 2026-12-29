import { join } from "node:path";
import type { Chapter, Course } from "../../format/course.ts";
import {
  type ClaudeCall,
  STATUS_FORMAT_VERSION,
  type SupportStatus,
  supportStatusSchema,
} from "../../format/status.ts";
import type { Support } from "../../format/supports.ts";
import type { Config } from "../config.ts";
import { readJson, writeJson } from "./files.ts";

export type Failed<Code extends string> = {
  ok: false;
  error: { code: Code; message: string };
};

/** How a chapter ended without failing, with the line that says it. */
export type Done = {
  ok: true;
  /** `ignored`: nothing to write from, not counted. */
  outcome: "written" | "up-to-date" | "ignored";
  log: string;
};

export type Tally = {
  written: number;
  skipped: number;
  failed: number;
  /** A tool became unavailable: the chapters left were not started. */
  interrupted: boolean;
  /** That tool is Claude: no further call can succeed. */
  claudeDown: boolean;
};

const CLAUDE_DOWN = ["claude-unavailable", "claude-not-found"];
/** The failures that every other chapter would meet too. */
const INTERRUPTING = [...CLAUDE_DOWN, "edge-absent"];

/** The state of the attempt under way on one support of one chapter. */
function keeper(statusPath: string, last: SupportStatus | undefined) {
  const calls = last?.state === "failed" ? [...last.calls] : [];
  // What the version still on disk cost, for the token score
  const readyCalls = last?.state === "ready" ? last.calls : last?.readyCalls;

  const state = {
    /** The last attempt, before this one. */
    last,
    readyCalls,
    fingerprint: undefined as string | undefined,
    removals: undefined as number | undefined,
    /** False once a partial version replaces the file: it is not a `ready` one. */
    keepsReady: true,
    write: (result: SupportStatus["state"], reason?: string) =>
      writeJson(statusPath, {
        formatVersion: STATUS_FORMAT_VERSION,
        state: result,
        ...(reason !== undefined && { reason }),
        ...(state.removals !== undefined && { removals: state.removals }),
        ...(state.fingerprint !== undefined && {
          fingerprint: state.fingerprint,
        }),
        calls,
        ...(result === "failed" &&
          state.keepsReady &&
          readyCalls !== undefined && { readyCalls }),
      } satisfies SupportStatus),
    fail: async <Code extends string>(
      code: Code,
      message: string,
    ): Promise<Failed<Code>> => {
      await state.write("failed", message);
      return { ok: false, error: { code, message } };
    },
    // Written at once: a run stopped before the end keeps the tokens it spent
    record: async (call: ClaudeCall) => {
      calls.push(call);
      await state.write("failed", "Génération interrompue.");
    },
  };
  return state;
}

export type StatusKeeper = ReturnType<typeof keeper>;

/**
 * Runs one attempt on a support of a chapter, with the keeper of its state. An
 * unexpected error marks the support failed.
 */
export async function attempt<Result>(
  folder: string,
  support: Support,
  run: (status: StatusKeeper) => Promise<Result>,
): Promise<Result | Failed<"invalid-state" | "unexpected">> {
  const file = `${support}.status.json`;
  const statusPath = join(folder, file);
  const previous = await readJson(statusPath, supportStatusSchema);
  // Left as it is: overwriting it would lose the tokens already counted
  if (!previous.ok) {
    return {
      ok: false,
      error: {
        code: "invalid-state",
        message: `${file} illisible : ${previous.error.message}`,
      },
    };
  }
  const status = keeper(statusPath, previous.value);
  try {
    return await run(status);
  } catch (error) {
    // The support is under way: an unexpected error marks it failed too
    return status.fail("unexpected", `Échec inattendu : ${String(error)}`);
  }
}

export type QueueInput = {
  course: Course;
  /** Only this chapter, when given. */
  chapter?: string | undefined;
  config: Config;
  log: (message: string) => void;
  logError: (message: string) => void;
};

/**
 * Writes one support of the chapters that have slides, a few at a time. A failed
 * chapter does not stop the others, unless a tool is unavailable.
 */
export async function runQueue(
  { course, chapter: only, config, log, logError }: QueueInput,
  writeChapter: (chapter: Chapter) => Promise<Done | Failed<string>>,
): Promise<Tally> {
  const queue = course.chapters.filter(
    (chapter) =>
      chapter.slides.length > 0 && (only === undefined || chapter.id === only),
  );
  const tally = {
    written: 0,
    skipped: 0,
    failed: 0,
    interrupted: false,
    claudeDown: false,
  };

  const write = async (chapter: Chapter) => {
    const result = await writeChapter(chapter);
    if (!result.ok) {
      const { code, message } = result.error;
      tally.failed++;
      tally.interrupted ||= INTERRUPTING.includes(code);
      tally.claudeDown ||= CLAUDE_DOWN.includes(code);
      logError(`[${chapter.id}] ${message}`);
      return;
    }
    if (result.outcome === "written") tally.written++;
    if (result.outcome === "up-to-date") tally.skipped++;
    log(result.log);
  };

  // The calls of a chapter follow one another: one call per worker at a time
  const work = async () => {
    while (!tally.interrupted) {
      const chapter = queue.shift();
      if (!chapter) return;
      // Caught here so that no worker outlives the run and its lock
      try {
        await write(chapter);
      } catch (error) {
        tally.failed++;
        logError(`[${chapter.id}] Échec inattendu : ${String(error)}`);
      }
    }
  };
  await Promise.all(Array.from({ length: config.concurrency }, work));
  return tally;
}
