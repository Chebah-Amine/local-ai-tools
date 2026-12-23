import { useEffect, useState, useSyncExternalStore } from "react";
import type { Support } from "../format/supports.ts";
import {
  type CourseView,
  type Fetch,
  loadLibrary,
  type SupportState,
} from "./library.ts";
import { type ChapterView, loadChapter } from "./notes/chapter.ts";
import { Notes } from "./notes/Notes.tsx";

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

const FETCH_TIMEOUT_MS = 10_000;

type Library = CourseView[] | "loading" | "unreachable";

const get: Fetch = (url) =>
  fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });

function useHash(): string {
  return useSyncExternalStore(
    (notify) => {
      window.addEventListener("hashchange", notify);
      return () => window.removeEventListener("hashchange", notify);
    },
    () => window.location.hash,
  );
}

function CourseMarks({ course }: { course: CourseView }) {
  return (
    <>
      {course.splitFailed && <span className="mark">découpage échoué</span>}
      {course.toRegenerate && <span className="mark">à régénérer</span>}
    </>
  );
}

function CourseList({ courses }: { courses: CourseView[] }) {
  if (courses.length === 0) {
    return (
      <p>
        Aucun cours pour l'instant. Placez les fichiers d'un cours dans{" "}
        <code>cours/&lt;dossier&gt;/</code>, puis lancez{" "}
        <code>npm run generate -- &lt;course-slug&gt;</code>.
      </p>
    );
  }
  return (
    <ul>
      {courses.map((course) => (
        <li key={course.slug}>
          <a href={`#/${course.slug}`}>{course.title}</a>
          <CourseMarks course={course} />
        </li>
      ))}
    </ul>
  );
}

function Unreachable() {
  return (
    <p role="alert">
      Impossible de lire les cours. Vérifiez que Revisio est toujours ouvert,
      puis rechargez la page.
    </p>
  );
}

function SupportLine({
  support,
  state,
}: {
  support: Support;
  state: SupportState;
}) {
  return (
    <>
      {SUPPORT_NAMES[support]} :{" "}
      <span className={`state ${state}`}>{STATE_NAMES[state]}</span>
    </>
  );
}

function hasSheet({ supports }: CourseView["chapters"][number]): boolean {
  return supports.some(
    ({ support, state }) =>
      support === "notes" && (state === "ready" || state === "update-failed"),
  );
}

function CourseChapters({ course }: { course: CourseView }) {
  return (
    <>
      <h2>
        {course.title}
        <CourseMarks course={course} />
      </h2>
      {course.chapters.length === 0 ? (
        <p>Aucun chapitre à afficher.</p>
      ) : (
        <ol>
          {course.chapters.map((chapter) => (
            <li key={chapter.id}>
              <h3>
                {hasSheet(chapter) ? (
                  <a href={`#/${course.slug}/${chapter.id}`}>{chapter.title}</a>
                ) : (
                  chapter.title
                )}
              </h3>
              <ul className="supports">
                {chapter.supports.map(({ support, state }) => (
                  <li key={support}>
                    <SupportLine support={support} state={state} />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

function Page({ library, slug }: { library: Library; slug: string }) {
  if (library === "loading") return <p>Chargement…</p>;
  if (library === "unreachable") return <Unreachable />;
  if (!slug) return <CourseList courses={library} />;
  const course = library.find((item) => item.slug === slug);
  return (
    <>
      <nav>
        <a href="#/">Tous les cours</a>
      </nav>
      {course ? (
        <CourseChapters course={course} />
      ) : (
        <p>Ce cours n'existe pas.</p>
      )}
    </>
  );
}

type Chapter =
  ChapterView | "loading" | "unreachable" | "unreadable" | "unknown";

/** Loaded when it opens, so that a new generation shows. */
function ChapterPage({ slug, chapterId }: { slug: string; chapterId: string }) {
  const [chapter, setChapter] = useState<Chapter>("loading");

  useEffect(() => {
    // The list may have been scrolled far down
    window.scrollTo(0, 0);
    loadChapter(get, slug, chapterId).then(
      (view) => setChapter(view ?? "unknown"),
      () => setChapter("unreachable"),
    );
  }, [slug, chapterId]);

  if (chapter === "loading") return <p>Chargement…</p>;
  if (chapter === "unreachable") return <Unreachable />;
  if (chapter === "unknown" || chapter === "unreadable") {
    return (
      <>
        <nav>
          <a href="#/">Tous les cours</a>
        </nav>
        <p>
          {chapter === "unknown"
            ? "Ce chapitre n'existe pas."
            : "Ce cours est à régénérer."}
        </p>
      </>
    );
  }
  return (
    <>
      <nav>
        <a href={`#/${slug}`}>{chapter.courseTitle}</a>
      </nav>
      <h2>{chapter.title}</h2>
      <p>Document : {chapter.document}</p>
      <p>
        <SupportLine support="notes" state={chapter.state} />
      </p>
      {chapter.sheet && <Notes sheet={chapter.sheet} />}
    </>
  );
}

export function App() {
  const [library, setLibrary] = useState<Library>("loading");
  const [slug = "", ...rest] = useHash().replace(/^#\/?/, "").split("/");
  const chapterId = rest.join("/");

  // A chapter page does not load the list: its absent files log console errors
  const onList = !chapterId;
  useEffect(() => {
    if (!onList) return;
    loadLibrary(get).then(setLibrary, () => setLibrary("unreachable"));
  }, [onList]);

  return (
    <main>
      <h1>Revisio</h1>
      {chapterId ? (
        <ChapterPage
          key={`${slug}/${chapterId}`}
          slug={slug}
          chapterId={chapterId}
        />
      ) : (
        <Page library={library} slug={slug} />
      )}
    </main>
  );
}
