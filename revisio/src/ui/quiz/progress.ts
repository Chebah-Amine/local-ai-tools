import { z } from "zod";
import { QUIZ_CHOICES } from "../../format/quiz.ts";
import {
  progressKey,
  readStored,
  removeStored,
  writeStored,
} from "../progress.ts";

const storedSchema = z.strictObject({
  /** `dataHash` of the quiz the answers were given to. */
  quiz: z.string(),
  /** The chosen choices, in question order; `null` for a skipped one. */
  answers: z.array(
    z
      .int()
      .min(0)
      .max(QUIZ_CHOICES - 1)
      .nullable(),
  ),
});

/** One entry per question up to the last answered one. */
export type Answers = (number | null)[];

const key = (slug: string, chapterId: string) =>
  progressKey(slug, chapterId, "quiz");

/**
 * The stored answers to this quiz of `total` questions; none when there are
 * none to trust.
 */
export function loadAnswers(
  slug: string,
  chapterId: string,
  hash: string,
  total: number,
): Answers {
  const stored = readStored(key(slug, chapterId), storedSchema);
  const fits = stored?.quiz === hash && stored.answers.length <= total;
  return fits ? stored.answers : [];
}

export function saveAnswers(
  slug: string,
  chapterId: string,
  hash: string,
  answers: Answers,
): void {
  writeStored(key(slug, chapterId), { quiz: hash, answers });
}

export function clearAnswers(slug: string, chapterId: string): void {
  removeStored(key(slug, chapterId));
}
