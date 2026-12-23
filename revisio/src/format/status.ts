import { z } from "zod";

export const STATUS_FORMAT_VERSION = 1;

const count = z.int().nonnegative();

/** One call to Claude, as counted for the token scores. */
export const claudeCallSchema = z.strictObject({
  /** A support name, or `course` for the chapter detection. */
  support: z.string().min(1),
  step: z.string().min(1),
  model: z.string().min(1),
  effort: z.string().min(1),
  outputTokens: count,
  thinkingTokens: count,
  inputTokens: count,
  cacheReadTokens: count,
  cacheCreationTokens: count,
  durationMs: count,
  /** Claude reported no token count: the zeros above are not a measure. */
  unknown: z.boolean(),
});

/** `content/<course-slug>/course.status.json`: the last split attempt. */
export const courseStatusSchema = z.strictObject({
  formatVersion: z.literal(STATUS_FORMAT_VERSION),
  state: z.enum(["ready", "failed"]),
  reason: z.string().optional(),
  pendingDocuments: z.array(z.string()),
  calls: z.array(claudeCallSchema),
  /** Index in `calls` where the last full split begins; 0 when absent. */
  fullSplitStart: count.optional(),
  /** Where a failed `--resplit` began, until one succeeds. */
  resplitStart: count.optional(),
});

export type ClaudeCall = z.infer<typeof claudeCallSchema>;
export type CourseStatus = z.infer<typeof courseStatusSchema>;

/** `<support>.status.json`: the last attempt to generate a support. */
export const supportStatusSchema = z.strictObject({
  formatVersion: z.literal(STATUS_FORMAT_VERSION),
  state: z.enum(["ready", "failed"]),
  reason: z.string().optional(),
  /** Elements the last attempt removed; absent if it never got that far. */
  removals: count.optional(),
  /** Hash of the inputs of the attempt; absent in older files. */
  fingerprint: z.string().optional(),
  /** Calls made since the previous `ready` version. */
  calls: z.array(claudeCallSchema),
  /** While `failed`: the calls of the last `ready` version. */
  readyCalls: z.array(claudeCallSchema).optional(),
});

export type SupportStatus = z.infer<typeof supportStatusSchema>;

/**
 * `content/<course-slug>/runs.json`: the fingerprint of the interface and data
 * format code at the start and end of each generation.
 */
export const runsSchema = z.strictObject({
  formatVersion: z.literal(STATUS_FORMAT_VERSION),
  runs: z.array(
    z.strictObject({
      /** `null` when git could not tell. */
      start: z.string().nullable(),
      /** Absent when the run did not end. */
      end: z.string().nullable().optional(),
    }),
  ),
});

export type Runs = z.infer<typeof runsSchema>;
