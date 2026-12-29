import { useEffect, useState } from "react";
import { CardsScreen } from "./cards/CardsScreen.tsx";
import { type CourseView, type Fetch, loadLibrary } from "./library.ts";
import { type ChapterView, loadChapter } from "./notes/chapter.ts";
import { SheetScreen } from "./notes/SheetScreen.tsx";
import { QuizScreen } from "./quiz/QuizScreen.tsx";
import { CourseChapters } from "./screens/CourseChapters.tsx";
import { CourseList } from "./screens/CourseList.tsx";
import { Loading, Message, Unreachable } from "./screens/Message.tsx";
import { type Address, parseAddress, useHash } from "./transition.ts";

const FETCH_TIMEOUT_MS = 10_000;

type Library = CourseView[] | "loading" | "unreachable";

const get: Fetch = (url) =>
  fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });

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

type ChapterPageProps = Address;

/** Loaded when it opens, so that a new generation shows. */
function ChapterPage({ slug, chapterId, section, support }: ChapterPageProps) {
  const [chapter, setChapter] = useState<Chapter>("loading");

  useEffect(() => {
    loadChapter(get, slug, chapterId).then(
      (view) => setChapter(view ?? "unknown"),
      () => setChapter("unreachable"),
    );
  }, [slug, chapterId]);

  if (typeof chapter !== "string") {
    const of = { slug, chapterId, chapter };
    if (support === "quiz") return <QuizScreen {...of} />;
    if (support === "cards") return <CardsScreen {...of} />;
    return <SheetScreen {...of} section={section} />;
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

export function App() {
  const [library, setLibrary] = useState<Library>("loading");
  const { slug, chapterId, section, support } = parseAddress(useHash());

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
      section={section}
      {...(support && { support })}
    />
  ) : (
    <main className="page">
      <Page library={library} slug={slug} />
    </main>
  );
}
