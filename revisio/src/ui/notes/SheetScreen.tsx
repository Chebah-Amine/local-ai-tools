import { useEffect, useLayoutEffect, useRef } from "react";
import { SupportLine } from "../screens/CourseChapters.tsx";
import { hue, morphName } from "../screens/hue.ts";
import { Icon } from "../screens/Icon.tsx";
import { Steps } from "../screens/Steps.tsx";
import type { ChapterView, Sheet } from "./chapter.ts";
import { Section } from "./Notes.tsx";
import { Inline } from "./text.tsx";

const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };

/** Where the arrow keys already have a use. */
const OWN_ARROWS =
  "input, select, textarea, [contenteditable], .table, .formula";

/** Left and Right go to the previous and next section, within the chapter. */
function useArrowKeys(at: number, total: number, address: string) {
  // Listening as soon as the section shows: no key press is lost or stale
  useLayoutEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const step = STEPS[event.key];
      if (!step || event.altKey || event.ctrlKey || event.metaKey) return;
      // Shift and an arrow select text
      if (event.shiftKey) return;
      const { target } = event;
      if (target instanceof Element && target.closest(OWN_ARROWS)) return;
      const to = at + step;
      if (to >= 1 && to <= total) window.location.hash = `${address}/${to}`;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [at, total, address]);
}

/**
 * A change of section can remove what had the focus, the next card first of
 * all: the new section then takes it, so that it is read and Tab goes on there.
 */
function useSectionFocus(at: number) {
  const article = useRef<HTMLElement>(null);
  const shown = useRef(at);
  useEffect(() => {
    if (shown.current === at) return;
    shown.current = at;
    const active = document.activeElement;
    if (active && active !== document.body) return;
    article.current?.focus({ preventScroll: true });
  }, [at]);
  return article;
}

type SectionsProps = {
  sections: Sheet["sections"];
  /** From 1. */
  at: number;
  address: string;
  onChoose?: () => void;
};

/** The list of the sections, the current one marked. */
function SectionList({ sections, at, address, onChoose }: SectionsProps) {
  return (
    <ol>
      {sections.map((item, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static content
        <li key={index}>
          <a
            href={`${address}/${index + 1}`}
            aria-current={index + 1 === at ? "step" : undefined}
            onClick={onChoose}
          >
            <Inline text={item.title} />
          </a>
        </li>
      ))}
    </ol>
  );
}

type BarProps = Pick<SectionsProps, "sections" | "at" | "address">;

/** On a narrow window: previous, the drawer of the sections, next. */
function PhoneBar({ sections, at, address }: BarProps) {
  const drawer = useRef<HTMLElement>(null);
  const close = () => drawer.current?.togglePopover(false);

  // "Back" and the arrow keys change the section under an open drawer
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs on each section
  useEffect(() => {
    drawer.current?.togglePopover(false);
  }, [at]);

  const arrow = (to: number, icon: "left" | "right", label: string) =>
    to >= 1 && to <= sections.length ? (
      <a className="arrow" href={`${address}/${to}`} aria-label={label}>
        <Icon name={icon} />
      </a>
    ) : (
      <button type="button" className="arrow" aria-label={label} disabled>
        <Icon name={icon} />
      </button>
    );

  return (
    <>
      <div className="bar">
        {arrow(at - 1, "left", "Section précédente")}
        <button type="button" className="count-button" popoverTarget="drawer">
          <Icon name="list" />
          <span className="sr">Sommaire, section </span>
          <span>
            {at} / {sections.length}
          </span>
        </button>
        {arrow(at + 1, "right", "Section suivante")}
      </div>
      <nav
        ref={drawer}
        className="drawer"
        id="drawer"
        popover="auto"
        aria-label="Sections"
      >
        <SectionList
          sections={sections}
          at={at}
          address={address}
          onChoose={close}
        />
      </nav>
    </>
  );
}

function Removals({ removals }: { removals: Sheet["removals"] }) {
  if (removals === 0) return null;
  return (
    <p className="removals">
      {removals === "unknown"
        ? "Nombre d'éléments retirés inconnu."
        : `${removals} élément(s) retiré(s) de cette fiche, faute d'avoir passé la relecture.`}
    </p>
  );
}

type Props = {
  slug: string;
  chapterId: string;
  chapter: ChapterView;
  /** From 1; past the last one shows the last one. */
  section: number;
};

/** One section of a sheet beside the rail of its chapter. */
export function SheetScreen({ slug, chapterId, chapter, section }: Props) {
  const { sheet, next } = chapter;
  const sections = sheet?.sections ?? [];
  const total = sections.length;
  const at = Math.min(section, total);
  const current = sections[at - 1];
  const address = `#/${slug}/${chapterId}`;
  const list = useRef<HTMLElement>(null);

  useArrowKeys(at, total, address);
  const article = useSectionFocus(at);

  // The current entry in the middle of the list, which scrolls on its own
  useEffect(() => {
    const nav = list.current;
    const here = nav?.querySelectorAll("a")[at - 1];
    if (!nav || !here) return;
    nav.scrollTop = here.offsetTop - (nav.clientHeight - here.offsetHeight) / 2;
  }, [at]);

  const following = sections[at];

  return (
    <div className={`sheet ${hue(chapter.rank)}`}>
      <header className="rail" style={morphName(chapter.rank)}>
        <a className="back" href={`#/${slug}`}>
          <Icon name="left" />
          <span className="name">
            <Inline text={chapter.courseTitle} />
          </span>
        </a>
        <h1>
          <Inline text={chapter.title} />
        </h1>
        <div className="info">
          <p>Document : {chapter.document}</p>
          <p>
            <SupportLine support="notes" state={chapter.state} />
          </p>
          {chapter.diagramsState && (
            <p>
              <SupportLine support="diagrams" state={chapter.diagramsState} />
            </p>
          )}
          {chapter.quizState && (
            <p>
              <SupportLine support="quiz" state={chapter.quizState} />
            </p>
          )}
          {chapter.cardsState && (
            <p>
              <SupportLine support="cards" state={chapter.cardsState} />
            </p>
          )}
          {chapter.quiz && (
            <a className="support-link" href={`${address}/qcm`}>
              Faire le QCM
            </a>
          )}
          {chapter.cards && (
            <a className="support-link" href={`${address}/cartes`}>
              Réviser les cartes
            </a>
          )}
          {sheet && <Removals removals={sheet.removals} />}
        </div>
        {sheet && (
          <nav ref={list} aria-label="Sections">
            <SectionList sections={sections} at={at} address={address} />
          </nav>
        )}
      </header>
      <main>
        {current && (
          <>
            <Steps total={total} reached={at} />
            {/* A new article per section: no scroll is carried over */}
            <article
              key={at}
              ref={article}
              tabIndex={-1}
              aria-label={`Section ${at} sur ${total}`}
            >
              <p className="count">
                Section {at} sur {total}
              </p>
              <Section section={current} />
              {!following && chapter.quiz && (
                <a className="next" href={`${address}/qcm`}>
                  <span>Pour vérifier</span>
                  <b className="next-title">Faire le QCM</b>
                  <Icon name="right" />
                </a>
              )}
              {!following && chapter.cards && (
                <a className="next" href={`${address}/cartes`}>
                  <span>Pour mémoriser</span>
                  <b className="next-title">Réviser les cartes</b>
                  <Icon name="right" />
                </a>
              )}
              {following ? (
                <a className="next" href={`${address}/${at + 1}`}>
                  <span>Section suivante</span>
                  <b className="next-title">
                    <Inline text={following.title} />
                  </b>
                  <Icon name="right" />
                </a>
              ) : next ? (
                <a
                  className={`next ${hue(next.rank)}`}
                  href={`#/${slug}/${next.id}`}
                >
                  <span>Chapitre suivant</span>
                  <b className="next-title">
                    <Inline text={next.title} />
                  </b>
                  <Icon name="right" />
                </a>
              ) : (
                <a className="next" href={`#/${slug}`}>
                  <span>Fin du chapitre</span>
                  <b className="next-title">Retour aux chapitres</b>
                  <Icon name="right" />
                </a>
              )}
            </article>
          </>
        )}
      </main>
      {current && <PhoneBar sections={sections} at={at} address={address} />}
    </div>
  );
}
