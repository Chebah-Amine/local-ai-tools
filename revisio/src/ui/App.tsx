import { useEffect, useState, useSyncExternalStore } from "react";
import type { Support } from "../format/supports.ts";
import { type CourseView, loadLibrary, type SupportState } from "./library.ts";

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
              <h3>{chapter.title}</h3>
              <ul className="supports">
                {chapter.supports.map(({ support, state }) => (
                  <li key={support}>
                    {SUPPORT_NAMES[support]} :{" "}
                    <span className={`state ${state}`}>
                      {STATE_NAMES[state]}
                    </span>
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
  if (library === "unreachable") {
    return (
      <p role="alert">
        Impossible de lire les cours. Vérifiez que Revisio est toujours ouvert,
        puis rechargez la page.
      </p>
    );
  }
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

export function App() {
  const [library, setLibrary] = useState<Library>("loading");
  const slug = useHash().replace(/^#\/?/, "");

  useEffect(() => {
    loadLibrary((url) =>
      fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) }),
    ).then(setLibrary, () => setLibrary("unreachable"));
  }, []);

  return (
    <main>
      <h1>Revisio</h1>
      <Page library={library} slug={slug} />
    </main>
  );
}
