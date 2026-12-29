import { createHash } from "node:crypto";
import type { Notes } from "../../format/notes.ts";
import {
  QUIZ_CHOICES,
  QUIZ_LIMITS,
  type QuizAnswerQuestion,
} from "../../format/quiz.ts";
import { normalize } from "./notes.ts";

const NAMES =
  "(?:[Rr]éponse|[Cc]hoix|[Oo]ption|[Pp]roposition|[Aa]nswer|[Cc]hoice)s?";
/**
 * « réponse B », « choix 2 », « la réponse est B » : the letter is upper case,
 * not the word « a ». After a verb only a letter counts: « est 2 fois » is not
 * a choice. No two adjacent `\s*`: they backtrack quadratically.
 */
const BY_LABEL = new RegExp(
  `(?<!\\p{L})${NAMES}(?:\\s+(?:[(«"]\\s*)?[A-Da-d1-4](?<![a-d])|\\s+[(«"]\\s*[a-d]|(?:\\s+(?:correcte?|juste|est|is))+(?:\\s*:)?\\s+(?:[(«"]\\s*)?[A-D]|\\s*:\\s*[A-D])(?![\\p{L}\\p{N}'’]|[.,]\\p{N})`,
  "u",
);
/** « la deuxième réponse », “the last choice”. */
const BY_RANK =
  /(?<!\p{L})(?:[1-4](?:re|er|e|ème|st|nd|rd|th)|premi(?:er|ère)|deuxième|seconde?|troisième|quatrième|derni(?:er|ère)|first|second|third|fourth|last)s?\s+(?:réponse|choix|option|proposition|answer|choice)s?(?!\p{L})/iu;

function textDefect(
  value: string,
  limit: number,
  name: string,
): string | undefined {
  if (value.trim() === "") return `${name} : texte vide`;
  if (value.length > limit) return `${name} : plus de ${limit} caractères`;
  return undefined;
}

function citationDefects(elements: string[], sheet: Notes): string[] {
  if (elements.length === 0) return ["aucun élément de la fiche cité"];
  const natures = new Map(
    sheet.sections.flatMap((section) =>
      section.elements.map(({ id, nature }) => [id, nature] as const),
    ),
  );
  return elements.flatMap((element) => {
    const nature = natures.get(element);
    if (nature === undefined) return [`élément inconnu : « ${element} »`];
    if (nature === "complement") {
      return [`élément « ${element} » cité : c'est un Complément`];
    }
    return [];
  });
}

/** What the code refuses on one question, each prefixed with its identifier. */
export function findQuestionDefects(
  id: string,
  { statement, choices, answer, explanation, elements }: QuizAnswerQuestion,
  sheet: Notes,
): string[] {
  const defects = [
    textDefect(statement, QUIZ_LIMITS.statement, "énoncé"),
    textDefect(explanation, QUIZ_LIMITS.explanation, "explication"),
    ...choices.map((choice) => textDefect(choice, QUIZ_LIMITS.choice, "choix")),
  ].filter((defect) => defect !== undefined);
  if (choices.length !== QUIZ_CHOICES) {
    defects.push(`${choices.length} choix au lieu de ${QUIZ_CHOICES}`);
  }
  // Compared as displayed: the bold and code marks do not tell choices apart
  const shown = choices.map((choice) =>
    normalize(choice.replace(/\*\*|`/g, "")),
  );
  if (new Set(shown).size !== choices.length) {
    defects.push("deux choix identiques");
  }
  if (answer < 0 || answer >= QUIZ_CHOICES) {
    defects.push(`« answer » hors de 0 à ${QUIZ_CHOICES - 1}`);
  }
  if (BY_LABEL.test(explanation) || BY_RANK.test(explanation)) {
    defects.push(
      "l'explication désigne un choix par sa lettre ou son rang, alors que l'ordre des choix change",
    );
  }
  defects.push(...citationDefects(elements, sheet));
  return defects.map((defect) => `${id} : ${defect}.`);
}

/**
 * The same question with its choices in an order that depends on its texts
 * only, not on the one Claude gave: the right choice does not stay in place.
 */
export function orderChoices<Question extends QuizAnswerQuestion>(
  question: Question,
): Question {
  const rank = (choice: string) =>
    createHash("sha256")
      .update(JSON.stringify([question.statement, choice]))
      .digest("hex");
  const choices = [...question.choices].sort((a, b) =>
    rank(a).localeCompare(rank(b)),
  );
  return {
    ...question,
    choices,
    answer: choices.indexOf(question.choices[question.answer] as string),
  };
}
