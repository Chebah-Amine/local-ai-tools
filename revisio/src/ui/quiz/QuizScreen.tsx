import { useRef, useState } from "react";
import type {
  ChapterView,
  SheetQuestion,
  SheetQuiz,
} from "../notes/chapter.ts";
import { Inline } from "../notes/text.tsx";
import { Browse } from "../screens/Browse.tsx";
import { DerivedScreen } from "../screens/DerivedScreen.tsx";
import { Origin } from "../screens/Origin.tsx";
import { Steps } from "../screens/Steps.tsx";
import { useFocusAfterRender } from "../screens/useFocusAfterRender.ts";
import { clearAnswers, loadAnswers, saveAnswers } from "./progress.ts";

type ChoiceProps = {
  text: string;
  /** Absent until the question is answered. */
  mark?: "right" | "wrong" | "other" | undefined;
  onChoose: () => void;
};

const MARK_NAMES = { right: "Bonne réponse", wrong: "Votre réponse" };

function Choice({ text, mark, onChoose }: ChoiceProps) {
  return (
    <button
      type="button"
      className={mark ? `choice ${mark}` : "choice"}
      disabled={mark !== undefined}
      onClick={onChoose}
    >
      <span>
        <Inline text={text} />
      </span>
      {(mark === "right" || mark === "wrong") && (
        <b className="mark-name">{MARK_NAMES[mark]}</b>
      )}
    </button>
  );
}

/** Why the right choice is right, and where the course says it. */
function Correction({ question }: { question: SheetQuestion }) {
  return (
    <>
      <p className="explanation">
        <Inline text={question.explanation} />
      </p>
      <Origin sources={question.sources} correction={question.correction} />
    </>
  );
}

type QuestionsProps = { slug: string; chapterId: string; quiz: SheetQuiz };

/** One question at a time, then the score. */
function Questions({ slug, chapterId, quiz }: QuestionsProps) {
  const { hash, questions } = quiz;
  const total = questions.length;
  const [answers, setAnswers] = useState(() =>
    loadAnswers(slug, chapterId, hash, total),
  );
  // The first unanswered question; `total` shows the score alone
  const [at, setAt] = useState(() => {
    const open = Array.from({ length: total }, (_, index) => index);
    return open.find((index) => (answers[index] ?? null) === null) ?? total;
  });
  const question = questions[at];
  const chosen = answers[at] ?? null;
  const answered = chosen !== null;
  const given = answers.filter((choice) => choice !== null).length;

  const focusAfterRender = useFocusAfterRender();
  const verdict = useRef<HTMLOutputElement>(null);
  const statement = useRef<HTMLHeadingElement>(null);

  const result = useRef<HTMLParagraphElement>(null);

  const choose = (choice: number) => {
    const next = Array.from(
      { length: Math.max(answers.length, at + 1) },
      (_, index) => (index === at ? choice : (answers[index] ?? null)),
    );
    focusAfterRender(verdict);
    setAnswers(next);
    saveAnswers(slug, chapterId, hash, next);
  };
  const show = (index: number) => {
    focusAfterRender(index < total ? statement : result);
    setAt(index);
  };
  const restart = () => {
    clearAnswers(slug, chapterId);
    setAnswers([]);
    show(0);
  };

  const right = answers.filter(
    (choice, index) => choice === questions[index]?.answer,
  ).length;
  const score = (
    <>
      <p ref={result} className="score" tabIndex={-1}>
        {right} bonne(s) réponse(s) sur {total}
      </p>
      {given < total && <p>{total - given} question(s) sans réponse</p>}
      <button type="button" className="proceed" onClick={restart}>
        Recommencer
      </button>
    </>
  );

  const previous =
    at > 0
      ? { label: "Question précédente", onClick: () => show(at - 1) }
      : undefined;

  if (!question) {
    return (
      <>
        <Steps total={total} reached={total} />
        <article aria-label="Résultat">
          {score}
          <Browse previous={previous} />
        </article>
      </>
    );
  }

  // Once all is answered, the last question shows the score itself
  const last = given < total ? "Voir le résultat" : undefined;
  const label = at + 1 < total ? "Question suivante" : last;
  const forth = label ? { label, onClick: () => show(at + 1) } : undefined;

  const mark = (index: number) => {
    if (!answered) return undefined;
    if (index === question.answer) return "right";
    return index === chosen ? "wrong" : "other";
  };

  return (
    <>
      <Steps total={total} reached={at + 1} />
      <article aria-label={`Question ${at + 1} sur ${total}`}>
        <p className="count">
          Question {at + 1} sur {total}
        </p>
        <h2 ref={statement} tabIndex={-1}>
          <Inline text={question.statement} />
        </h2>
        <ul className="choices">
          {question.choices.map((choice, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static content
            <li key={`${at}-${index}`}>
              <Choice
                text={choice}
                mark={mark(index)}
                onChoose={() => choose(index)}
              />
            </li>
          ))}
        </ul>
        {/* Always there, so that its new text is announced */}
        <output ref={verdict} className="verdict" tabIndex={-1}>
          {answered && (chosen === question.answer ? "Juste" : "Faux")}
          {/* The marked choices are disabled: Tab does not reach them */}
          {answered && chosen !== question.answer && (
            <span className="sr">
              . Bonne réponse :{" "}
              <Inline text={question.choices[question.answer] ?? ""} />
            </span>
          )}
        </output>
        {answered && <Correction question={question} />}
        {at + 1 === total && given === total && score}
        <Browse previous={previous} next={forth} />
      </article>
    </>
  );
}

type Props = { slug: string; chapterId: string; chapter: ChapterView };

/** The quiz of a chapter. */
export function QuizScreen({ slug, chapterId, chapter }: Props) {
  const { quiz } = chapter;
  return (
    <DerivedScreen
      slug={slug}
      chapterId={chapterId}
      chapter={chapter}
      support="quiz"
      empty="Aucun QCM à afficher pour ce chapitre."
    >
      {quiz && <Questions slug={slug} chapterId={chapterId} quiz={quiz} />}
    </DerivedScreen>
  );
}
