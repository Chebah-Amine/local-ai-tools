import { z } from "zod";

export const QUIZ_FORMAT_VERSION = 1;

export const QUIZ_CHOICES = 4;

/** Longest texts a published question may hold, in characters. */
export const QUIZ_LIMITS = {
  statement: 300,
  choice: 150,
  explanation: 300,
} as const;

const text = z.string().min(1);

/**
 * A question as Claude writes it. Its shape is loose: a bad question is a
 * defect repaired alone, not a reason to refuse the whole answer.
 */
const answerQuestion = z.strictObject({
  statement: z.string(),
  choices: z.array(z.string()),
  /** 0-based index of the right choice. */
  answer: z.int(),
  explanation: z.string(),
  /** Identifiers of the elements of the notes it comes from. */
  elements: z.array(z.string()),
});

/** What Claude answers for the quiz of one chapter. */
export const quizAnswerSchema = z.strictObject({
  questions: z.array(answerQuestion).min(1),
});

/** What Claude answers when it proofreads questions: the faulty ones only. */
export const quizReviewAnswerSchema = z.strictObject({
  defects: z.array(z.strictObject({ question: text, reason: text })),
});

/** What Claude answers when it rewrites the faulty questions. */
export const quizRepairAnswerSchema = z.strictObject({
  repairs: z.array(z.strictObject({ id: text, question: answerQuestion })),
});

const question = z.strictObject({
  id: text,
  statement: text.max(QUIZ_LIMITS.statement),
  choices: z.array(text.max(QUIZ_LIMITS.choice)).length(QUIZ_CHOICES),
  answer: z
    .int()
    .min(0)
    .max(QUIZ_CHOICES - 1),
  explanation: text.max(QUIZ_LIMITS.explanation),
  elements: z.array(text).min(1),
});

/** `content/<course-slug>/<chapter-id>/quiz.json`. */
export const quizSchema = z.strictObject({
  formatVersion: z.literal(QUIZ_FORMAT_VERSION),
  /** `notesHash` of the notes the questions come from. */
  notes: text,
  questions: z.array(question).min(1),
});

export type QuizAnswerQuestion = z.infer<typeof answerQuestion>;
export type Quiz = z.infer<typeof quizSchema>;
