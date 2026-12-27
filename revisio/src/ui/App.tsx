import { useEffect, useState, useSyncExternalStore } from "react";
import { type CourseView, type Fetch, loadLibrary } from "./library.ts";
import { type ChapterView, loadChapter } from "./notes/chapter.ts";
import { Notes } from "./notes/Notes.tsx";
import { CourseChapters, SupportLine } from "./screens/CourseChapters.tsx";
import { CourseList } from "./screens/CourseList.tsx";
import { Loading, Message, Unreachable } from "./screens/Message.tsx";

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

function Page({ library, slug }: { library: Library; slug: string }) {
  if (library === "loading") return <Loading />;
  if (library === "unreachable") return <Unreachable />;
  if (!slug) return <CourseList courses={library} />;
  const course = library.find((item) => item.slug === slug);
  return course ? (
    <CourseChapters course={course} />
  ) : (
    <Message title="Ce cours n'existe pas." back />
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

  if (chapter === "loading") return <Loading />;
  if (chapter === "unreachable") return <Unreachable />;
  if (chapter === "unknown" || chapter === "unreadable") {
    return (
      <Message
        title={
          chapter === "unknown"
            ? "Ce chapitre n'existe pas."
            : "Ce cours est à régénérer."
        }
        back
      />
    );
  }
  return (
    <div className="reading">
      <h1 className="brand">Revisio</h1>
      <nav>
        <a href={`#/${slug}`}>{chapter.courseTitle}</a>
      </nav>
      <h2>{chapter.title}</h2>
      <p>Document : {chapter.document}</p>
      <p>
        <SupportLine support="notes" state={chapter.state} />
      </p>
      {chapter.sheet && <Notes sheet={chapter.sheet} />}
    </div>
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
    <main className="page">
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
