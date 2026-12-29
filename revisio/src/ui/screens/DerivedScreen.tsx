import type { ReactNode } from "react";
import type { ChapterView } from "../notes/chapter.ts";
import { Inline } from "../notes/text.tsx";
import { SupportLine } from "./CourseChapters.tsx";
import { hue, morphName } from "./hue.ts";
import { Icon } from "./Icon.tsx";

type Props = {
  slug: string;
  chapterId: string;
  chapter: ChapterView;
  support: "quiz" | "cards";
  /** Said when there is nothing to show. */
  empty: string;
  /** Absent when there is nothing to show. */
  children?: ReactNode;
};

/** A support derived from the sheet, beside the rail of its chapter. */
export function DerivedScreen({
  slug,
  chapterId,
  chapter,
  support,
  empty,
  children,
}: Props) {
  const sheet = `#/${slug}/${chapterId}`;
  const state = support === "quiz" ? chapter.quizState : chapter.cardsState;

  return (
    <div className={`sheet derived ${hue(chapter.rank)}`}>
      <header className="rail" style={morphName(chapter.rank)}>
        <a className="back" href={sheet}>
          <Icon name="left" />
          La fiche
        </a>
        <h1>
          <Inline text={chapter.title} />
        </h1>
        {state && (
          <div className="info">
            <p>
              <SupportLine support={support} state={state} />
            </p>
          </div>
        )}
      </header>
      <main>
        {children ?? (
          <article>
            <p>{empty}</p>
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
