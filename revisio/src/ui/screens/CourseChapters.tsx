import type { Support } from "../../format/supports.ts";
import {
  type ChapterView,
  type CourseView,
  isReadable,
  type SupportState,
} from "../library.ts";
import { CourseMarks } from "./CourseList.tsx";
import { hue, morphName } from "./hue.ts";
import { Icon } from "./Icon.tsx";
import { BackToCourses } from "./Message.tsx";

const SUPPORT_NAMES: Record<Support, string> = {
  notes: "Fiche",
  diagrams: "Schémas",
  quiz: "QCM",
  cards: "Cartes",
};

const STATE_NAMES: Record<SupportState, string> = {
  "to-generate": "à générer",
  ready: "prêt",
  failed: "échoué",
  "update-failed": "échec de la mise à jour",
  "to-regenerate": "à régénérer",
};

export function SupportLine({
  support,
  state,
}: {
  support: Support;
  state: SupportState;
}) {
  return (
    <span className={`support ${state}`}>
      {SUPPORT_NAMES[support]} : <b>{STATE_NAMES[state]}</b>
    </span>
  );
}

function hasSheet({ supports }: ChapterView): boolean {
  return supports.some(
    ({ support, state }) => support === "notes" && isReadable(state),
  );
}

function Tile({
  slug,
  chapter,
  rank,
}: {
  slug: string;
  chapter: ChapterView;
  rank: number;
}) {
  const open = hasSheet(chapter);
  const content = (
    <>
      <span className="big" aria-hidden="true">
        {rank + 1}
      </span>
      <h2 className="tile-title">{chapter.title}</h2>
      <span className="foot">
        <span className="states">
          {chapter.supports.map(({ support, state }) => (
            <SupportLine key={support} support={support} state={state} />
          ))}
        </span>
        {open && (
          <span className="go">
            <Icon name="right" />
          </span>
        )}
      </span>
    </>
  );
  return open ? (
    <a
      className={`tile ${hue(rank)}`}
      style={morphName(rank)}
      href={`#/${slug}/${chapter.id}`}
    >
      {content}
    </a>
  ) : (
    <div className={`tile off ${hue(rank)}`} style={morphName(rank)}>
      {content}
    </div>
  );
}

export function CourseChapters({ course }: { course: CourseView }) {
  return (
    <>
      <BackToCourses />
      <h1 className="page-title">
        <span className="name">{course.title}</span>
        <CourseMarks course={course} />
      </h1>
      {course.chapters.length === 0 ? (
        <p>Aucun chapitre à afficher.</p>
      ) : (
        <ol className="tiles">
          {course.chapters.map((chapter, rank) => (
            <li key={chapter.id}>
              <Tile slug={course.slug} chapter={chapter} rank={rank} />
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
