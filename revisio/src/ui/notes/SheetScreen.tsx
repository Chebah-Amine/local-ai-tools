import { useEffect, useRef } from "react";
import { SupportLine } from "../screens/CourseChapters.tsx";
import { hue } from "../screens/hue.ts";
import { Icon } from "../screens/Icon.tsx";
import type { ChapterView, Sheet } from "./chapter.ts";
import { Inline, Section } from "./Notes.tsx";

const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };

/** Where the arrow keys already have a use. */
const OWN_ARROWS = "input, select, textarea, [contenteditable], .table";

/** Left and Right go to the previous and next section, within the chapter. */
function useArrowKeys(at: number, total: number, address: string) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const step = STEPS[event.key];
      if (!step || event.altKey || event.ctrlKey || event.metaKey) return;
      const { target } = event;
      if (target instanceof Element && target.closest(OWN_ARROWS)) return;
      const to = at + step;
      if (to >= 1 && to <= total) window.location.hash = `${address}/${to}`;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [at, total, address]);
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
      <header className="rail">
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
          {sheet && <Removals removals={sheet.removals} />}
        </div>
        {sheet && (
          <nav ref={list} aria-label="Sections">
            <ol>
              {sections.map((item, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: static content
                <li key={index}>
                  <a
                    href={`${address}/${index + 1}`}
                    aria-current={index + 1 === at ? "step" : undefined}
                  >
                    <Inline text={item.title} />
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}
      </header>
      <main>
        {current && (
          <>
            <div className="steps" aria-hidden="true">
              {sections.map((_, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: static content
                <i key={index} className={index < at ? "step on" : "step"} />
              ))}
            </div>
            {/* A new article per section: no focus or scroll is carried over */}
            <article key={at}>
              <p className="count">
                Section {at} sur {total}
              </p>
              <Section section={current} />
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
    </div>
  );
}
