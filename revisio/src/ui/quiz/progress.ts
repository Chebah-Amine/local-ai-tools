import { z } from "zod";
import { QUIZ_CHOICES, type Quiz } from "../../format/quiz.ts";

const storedSchema = z.strictObject({
  /** `quizHash` of the quiz the answers were given to. */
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
  `revisio:${slug}:${chapterId}:quiz`;

/** SHA-256 of the data of a quiz. */
export async function quizHash(quiz: Quiz): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(quiz)),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * The stored answers to this quiz of `total` questions; none when there are
 * none to trust. The storage may be refused: the quiz works without it.
 */
export function loadAnswers(
  slug: string,
  chapterId: string,
  hash: string,
  total: number,
): number[] {
  try {
    const stored = storedSchema.parse(
      JSON.parse(localStorage.getItem(key(slug, chapterId)) ?? "null"),
    );
    const fits = stored.quiz === hash && stored.answers.length <= total;
    return fits ? stored.answers : [];
  } catch {
    return [];
  }
}

export function saveAnswers(
  slug: string,
  chapterId: string,
  hash: string,
  answers: number[],
): void {
  try {
    localStorage.setItem(
      key(slug, chapterId),
      JSON.stringify({ quiz: hash, answers }),
    );
  } catch {
    // The answers last as long as the screen
  }
}

export function clearAnswers(slug: string, chapterId: string): void {
  try {
    localStorage.removeItem(key(slug, chapterId));
  } catch {
    // Nothing could be stored either
  }
}
