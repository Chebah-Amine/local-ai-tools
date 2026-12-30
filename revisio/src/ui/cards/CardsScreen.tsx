import { useRef, useState } from "react";
import type { ChapterView, SheetCards } from "../notes/chapter.ts";
import { Inline } from "../notes/text.tsx";
import { Browse } from "../screens/Browse.tsx";
import { DerivedScreen } from "../screens/DerivedScreen.tsx";
import { Origin } from "../screens/Origin.tsx";
import { Steps } from "../screens/Steps.tsx";
import { useFocusAfterRender } from "../screens/useFocusAfterRender.ts";
import { loadSession, saveSession } from "./progress.ts";
import {
  counts,
  judge,
  move,
  replayAll,
  replayMissed,
  type Session,
} from "./session.ts";

type SeriesProps = { slug: string; chapterId: string; deck: SheetCards };

/** One card at a time, then the count. */
function Series({ slug, chapterId, deck }: SeriesProps) {
  const { hash, cards } = deck;
  const [session, setSession] = useState(() =>
    loadSession(slug, chapterId, hash, cards.length),
  );
  const [flipped, setFlipped] = useState(false);
  const total = session.series.length;
  const card = cards[session.series[session.done] ?? -1];

  const focusAfterRender = useFocusAfterRender();
  const front = useRef<HTMLHeadingElement>(null);
  const back = useRef<HTMLOutputElement>(null);
  const result = useRef<HTMLParagraphElement>(null);

  const flip = () => {
    focusAfterRender(back);
    setFlipped(true);
  };
  const show = (next: Session) => {
    focusAfterRender(next.done < next.series.length ? front : result);
    setFlipped(false);
    setSession(next);
    saveSession(slug, chapterId, hash, next);
  };

  const previous =
    session.done > 0
      ? { label: "Carte précédente", onClick: () => show(move(session, -1)) }
      : undefined;

  if (!card) {
    const { known, missed } = counts(session);
    const unjudged = session.judged.length - known - missed;
    return (
      <>
        <Steps total={total} reached={total} />
        <article aria-label="Résultat">
          <p ref={result} className="score" tabIndex={-1}>
            {known} carte(s) sue(s) et {missed} à revoir
          </p>
          {unjudged > 0 && <p>{unjudged} carte(s) non jugée(s)</p>}
          <div className="actions">
            {missed > 0 && (
              <button
                type="button"
                className="proceed"
                onClick={() => show(replayMissed(session))}
              >
                Revoir les cartes à revoir
              </button>
            )}
            <button
              type="button"
              className="proceed"
              onClick={() => show(replayAll(session))}
            >
              Revoir toutes les cartes
            </button>
          </div>
          <Browse previous={previous} />
        </article>
      </>
    );
  }

  const position = `Carte ${session.done + 1} sur ${total}`;
  return (
    <>
      <Steps total={total} reached={session.done + 1} />
      <article aria-label={position}>
        <p className="count">{position}</p>
        <h2 ref={front} tabIndex={-1}>
          <Inline text={card.front} />
        </h2>
        {!flipped && (
          <button type="button" className="proceed" onClick={flip}>
            Retourner
          </button>
        )}
        {/* Always there, so that its new text is announced */}
        <output ref={back} className="answer" tabIndex={-1}>
          {flipped && <Inline text={card.back} />}
        </output>
        {flipped && (
          <>
            <Origin sources={card.sources} correction={card.correction} />
            <div className="actions">
              <button
                type="button"
                className="proceed"
                onClick={() => show(judge(session, true))}
              >
                Je savais
              </button>
              <button
                type="button"
                className="proceed"
                onClick={() => show(judge(session, false))}
              >
                À revoir
              </button>
            </div>
          </>
        )}
        <Browse
          previous={previous}
          next={{
            label:
              session.done + 1 < total ? "Carte suivante" : "Voir le résultat",
            onClick: () => show(move(session, 1)),
          }}
        />
      </article>
    </>
  );
}

type Props = { slug: string; chapterId: string; chapter: ChapterView };

/** The flashcards of a chapter. */
export function CardsScreen({ slug, chapterId, chapter }: Props) {
  const { cards } = chapter;
  return (
    <DerivedScreen
      slug={slug}
      chapterId={chapterId}
      chapter={chapter}
      support="cards"
      empty="Aucune carte à afficher pour ce chapitre."
    >
      {cards && <Series slug={slug} chapterId={chapterId} deck={cards} />}
    </DerivedScreen>
  );
}
