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
  /** The chosen choices, in question order. */
  answers: z.array(
    z
      .int()
      .min(0)
      .max(QUIZ_CHOICES - 1),
  ),
});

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
): number[] {
  const stored = readStored(key(slug, chapterId), storedSchema);
  const fits = stored?.quiz === hash && stored.answers.length <= total;
  return fits ? stored.answers : [];
}

export function saveAnswers(
  slug: string,
  chapterId: string,
  hash: string,
  answers: number[],
): void {
  writeStored(key(slug, chapterId), { quiz: hash, answers });
}

export function clearAnswers(slug: string, chapterId: string): void {
  removeStored(key(slug, chapterId));
}
