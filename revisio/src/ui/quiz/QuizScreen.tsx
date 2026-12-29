import { useEffect, useRef, useState } from "react";
import type {
  ChapterView,
  SheetQuestion,
  SheetQuiz,
} from "../notes/chapter.ts";
import { Inline, Sources } from "../notes/text.tsx";
import { SupportLine } from "../screens/CourseChapters.tsx";
import { hue, morphName } from "../screens/hue.ts";
import { Icon } from "../screens/Icon.tsx";
import { clearAnswers, loadAnswers, saveAnswers } from "./progress.ts";

function Steps({ total, reached }: { total: number; reached: number }) {
  return (
    <div className="steps" aria-hidden="true">
      {Array.from({ length: total }, (_, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static content
        <i key={index} className={index < reached ? "step on" : "step"} />
      ))}
    </div>
  );
}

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
      {question.sources.length > 0 && <Sources sources={question.sources} />}
      {question.correction && <p className="flag">Correction</p>}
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
  const [at, setAt] = useState(answers.length);
  const question = questions[at];
  const chosen = answers[at];
  const answered = chosen !== undefined;

  // Where the keyboard goes once the screen shows what was asked for
  const focus = useRef<"verdict" | "question">(undefined);
  const verdict = useRef<HTMLOutputElement>(null);
  const statement = useRef<HTMLHeadingElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs on each step
  useEffect(() => {
    if (focus.current === "verdict") verdict.current?.focus();
    if (focus.current === "question") statement.current?.focus();
    focus.current = undefined;
  }, [at, answers]);

  const choose = (choice: number) => {
    const given = [...answers, choice];
    focus.current = "verdict";
    setAnswers(given);
    saveAnswers(slug, chapterId, hash, given);
  };
  const show = (index: number) => {
    focus.current = "question";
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
      <p className="score">
        {right} bonne(s) réponse(s) sur {total}
      </p>
      <button type="button" className="proceed" onClick={restart}>
        Recommencer
      </button>
    </>
  );

  if (!question) {
    return (
      <>
        <Steps total={total} reached={total} />
        <article aria-label="Résultat">{score}</article>
      </>
    );
  }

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
        {answered && (
          <>
            <Correction question={question} />
            {at + 1 < total ? (
              <button
                type="button"
                className="proceed"
                onClick={() => show(at + 1)}
              >
                Question suivante
              </button>
            ) : (
              score
            )}
          </>
        )}
      </article>
    </>
  );
}

type Props = { slug: string; chapterId: string; chapter: ChapterView };

/** The quiz of a chapter, beside its rail. */
export function QuizScreen({ slug, chapterId, chapter }: Props) {
  const sheet = `#/${slug}/${chapterId}`;
  const { quiz } = chapter;

  return (
    <div className={`sheet quiz ${hue(chapter.rank)}`}>
      <header className="rail" style={morphName(chapter.rank)}>
        <a className="back" href={sheet}>
          <Icon name="left" />
          La fiche
        </a>
        <h1>
          <Inline text={chapter.title} />
        </h1>
        {chapter.quizState && (
          <div className="info">
            <p>
              <SupportLine support="quiz" state={chapter.quizState} />
            </p>
          </div>
        )}
      </header>
      <main>
        {quiz ? (
          <Questions slug={slug} chapterId={chapterId} quiz={quiz} />
        ) : (
          <article>
            <p>Aucun QCM à afficher pour ce chapitre.</p>
            <a className="next" href={sheet}>
              <span>Ce chapitre</span>
              <b className="next-title">Retour à la fiche</b>
              <Icon name="right" />
            </a>
          </article>
        )}
      </main>
    </div>
  );
}
