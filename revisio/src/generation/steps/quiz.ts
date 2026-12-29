import {
  QUIZ_FORMAT_VERSION,
  type QuizAnswerQuestion,
  quizAnswerSchema,
  quizRepairAnswerSchema,
  quizReviewAnswerSchema,
  quizSchema,
} from "../../format/quiz.ts";
import { quizFingerprint } from "../checks/fingerprint.ts";
import { findQuestionDefects, orderChoices } from "../checks/quiz.ts";
import { type Derived, shape, writeDerived } from "./derived.ts";
import type { NotesInput } from "./notes.ts";
import type { Tally } from "./support.ts";

const quiz: Derived<QuizAnswerQuestion> = {
  support: "quiz",
  item: "question",
  idPrefix: "q",
  limit: { key: "maxQuestions", of: (config) => config.maxQuestions },
  answer: shape(quizAnswerSchema, ({ questions }) => questions),
  review: shape(quizReviewAnswerSchema, ({ defects }) =>
    defects.map(({ question, reason }) => ({ id: question, reason })),
  ),
  repair: shape(quizRepairAnswerSchema, ({ repairs }) =>
    repairs.map(({ id, question }) => ({ id, content: question })),
  ),
  defects: findQuestionDefects,
  publish: orderChoices,
  version: QUIZ_FORMAT_VERSION,
  fileSchema: quizSchema,
  fingerprint: quizFingerprint,
  messages: {
    ignored: (chapter, reason) => `QCM ignorés : [${chapter}], ${reason}.`,
    upToDate: (chapter) => `QCM déjà à jour : [${chapter}]`,
    writing: ({ id, title }) => `QCM : Claude interroge « ${title} » [${id}]…`,
    written: (path) => `QCM écrit : ${path}`,
    reviewing: (count) => `QCM : Claude relit ${count} question(s)…`,
    repairing: (count) => `QCM : Claude répare ${count} question(s)…`,
    unknownItem: (name) =>
      `La relecture des QCM nomme une question inconnue : « ${name} ».`,
    noValidItem: (defects) => `Aucune question valide : ${defects}`,
  },
};

/** Writes the quiz of the chapters from their verified notes. */
export function writeQuizzes(input: NotesInput): Promise<Tally> {
  return writeDerived(quiz, input);
}
