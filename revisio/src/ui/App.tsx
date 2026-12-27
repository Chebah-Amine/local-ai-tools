import { useEffect, useState, useSyncExternalStore } from "react";
import { type CourseView, type Fetch, loadLibrary } from "./library.ts";
import { type ChapterView, loadChapter } from "./notes/chapter.ts";
import { SheetScreen } from "./notes/SheetScreen.tsx";
import { CourseChapters } from "./screens/CourseChapters.tsx";
import { CourseList } from "./screens/CourseList.tsx";
import { Loading, Message, Unreachable } from "./screens/Message.tsx";

const FETCH_TIMEOUT_MS = 10_000;

type Library = CourseView[] | "loading" | "unreachable";

const get: Fetch = (url) =>
  fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });

function useHash(): string {
  return useSyncExternalStore(
    (notify) => {
      // Every address opens at the top, "Back" included
      window.history.scrollRestoration = "manual";
      const change = () => {
        window.scrollTo(0, 0);
        notify();
      };
      window.addEventListener("hashchange", change);
      return () => window.removeEventListener("hashchange", change);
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

type ChapterPageProps = { slug: string; chapterId: string; section: number };

/** Loaded when it opens, so that a new generation shows. */
function ChapterPage({ slug, chapterId, section }: ChapterPageProps) {
  const [chapter, setChapter] = useState<Chapter>("loading");

  useEffect(() => {
    loadChapter(get, slug, chapterId).then(
      (view) => setChapter(view ?? "unknown"),
      () => setChapter("unreachable"),
    );
  }, [slug, chapterId]);

  if (typeof chapter !== "string") {
    return (
      <SheetScreen
        slug={slug}
        chapterId={chapterId}
        chapter={chapter}
        section={section}
      />
    );
  }
  return (
    <main className="page">
      {chapter === "loading" ? (
        <Loading />
      ) : chapter === "unreachable" ? (
        <Unreachable />
      ) : (
        <Message
          title={
            chapter === "unknown"
              ? "Ce chapitre n'existe pas."
              : "Ce cours est à régénérer."
          }
          back
        />
      )}
    </main>
  );
}

/** The section of an address, from 1: anything but a number is the first. */
function sectionNumber(text: string): number {
  return /^\d+$/.test(text) ? Math.max(1, Number(text)) : 1;
}

export function App() {
  const [library, setLibrary] = useState<Library>("loading");
  const [slug = "", chapterId = "", ...rest] = useHash()
    .replace(/^#\/?/, "")
    .split("/");

  // A chapter page does not load the list: its absent files log console errors
  const onList = !chapterId;
  useEffect(() => {
    if (!onList) return;
    loadLibrary(get).then(setLibrary, () => setLibrary("unreachable"));
  }, [onList]);

  return chapterId ? (
    <ChapterPage
      key={`${slug}/${chapterId}`}
      slug={slug}
      chapterId={chapterId}
      section={sectionNumber(rest.join("/"))}
    />
  ) : (
    <main className="page">
      <Page library={library} slug={slug} />
    </main>
  );
}
