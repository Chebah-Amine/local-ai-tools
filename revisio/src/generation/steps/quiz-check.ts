import type { Notes } from "../../format/notes.ts";
import {
  type QuizAnswerQuestion,
  quizRepairAnswerSchema,
  quizReviewAnswerSchema,
} from "../../format/quiz.ts";
import type { ClaudeCall } from "../../format/status.ts";
import { findQuestionDefects } from "../checks/quiz.ts";
import type { Config } from "../config.ts";
import type { ClaudeClient, ClaudeError, ClaudeRequest } from "../ports.ts";
import { applyRepairs, askAndRecord, checkAndRepair } from "./verify.ts";

export type QuizCheckContext = {
  claude: ClaudeClient;
  config: Config;
  /** An empty folder: Claude reads nothing. */
  cwd: string;
  /** What the code checks the citations against. */
  sheet: Notes;
  /** What Claude reads, without the questions. */
  material: object;
  prompts: { review: string; repair: string };
  limits: { maxTurns: number; timeoutMs: number };
  /** Records each call as soon as it is made. */
  onCall: (call: ClaudeCall) => Promise<void>;
  log: (message: string) => void;
};

type Identified = QuizAnswerQuestion & { id: string };
type Failed = { ok: false; error: ClaudeError };

export type CheckedQuiz =
  | {
      ok: true;
      accepted: Identified[];
      /** Why each removed question was; empty when all are accepted. */
      defects: string[];
      removals: number;
    }
  | Failed;

type Item = {
  id: string;
  question: QuizAnswerQuestion;
  /** Why it is refused, each prefixed with its identifier. */
  defects: string[];
};

function ask<T>(
  context: QuizCheckContext,
  request: Pick<
    ClaudeRequest<T>,
    "step" | "systemPrompt" | "schema" | "settings"
  >,
  questions: object[],
) {
  return askAndRecord(context, {
    ...request,
    support: "quiz",
    cwd: context.cwd,
    input: JSON.stringify({ ...context.material, questions }),
  });
}

/** A new call checks the questions against the notes. */
async function proofread(
  items: Item[],
  context: QuizCheckContext,
): Promise<{ ok: true } | Failed> {
  context.log(`QCM : Claude relit ${items.length} question(s)…`);
  const result = await ask(
    context,
    {
      step: "quiz-review",
      systemPrompt: context.prompts.review,
      schema: quizReviewAnswerSchema,
      settings: { ...context.config.steps.quizReview, ...context.limits },
    },
    items.map(({ id, question }) => ({ id, ...question })),
  );
  if (!result.ok) return result;

  for (const { question, reason } of result.value.defects) {
    const item = items.find(({ id }) => id === question);
    // The review cannot be trusted
    if (!item) {
      return {
        ok: false,
        error: {
          code: "invalid-output",
          message: `La relecture des QCM nomme une question inconnue : « ${question} ».`,
        },
      };
    }
    item.defects.push(`${item.id} : ${reason}`);
  }
  return { ok: true };
}

/** Claude rewrites the faulty questions; returns those it gave back. */
async function repair(
  items: Item[],
  context: QuizCheckContext,
): Promise<{ ok: true; value: Item[] } | Failed> {
  context.log(`QCM : Claude répare ${items.length} question(s)…`);
  const result = await ask(
    context,
    {
      step: "quiz-repair",
      systemPrompt: context.prompts.repair,
      schema: quizRepairAnswerSchema,
      settings: { ...context.config.steps.quiz, ...context.limits },
    },
    items.map(({ id, question, defects }) => ({ id, question, defects })),
  );
  if (!result.ok) return result;

  const repaired = applyRepairs(items, result.value.repairs, (item, given) => {
    item.question = given.question;
  });
  return { ok: true, value: repaired };
}

/**
 * Checks every question with the code then a review, and has the faulty ones
 * rewritten, `maxRepairs` times at most. Those still faulty are removed.
 */
export async function checkQuiz(
  questions: Identified[],
  context: QuizCheckContext,
): Promise<CheckedQuiz> {
  const items = questions.map(
    ({ id, ...question }): Item => ({ id, question, defects: [] }),
  );

  const checked = await checkAndRepair<Item, ClaudeError>(items, {
    maxRepairs: context.config.maxRepairs,
    inspect: async ({ id, question }) => ({
      ok: true,
      defects: findQuestionDefects(id, question, context.sheet),
    }),
    proofread: (conforming) => proofread(conforming, context),
    repair: (faulty) => repair(faulty, context),
  });
  if (!checked.ok) return checked;

  return {
    ok: true,
    accepted: items
      .filter((item) => item.defects.length === 0)
      .map(({ id, question }) => ({ id, ...question })),
    defects: checked.faulty.flatMap((item) => item.defects),
    removals: checked.faulty.length,
  };
}
