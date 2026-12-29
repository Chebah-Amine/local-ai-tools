import { useEffect, useState } from "react";
import { flushSync } from "react-dom";

export type Address = {
  slug: string;
  chapterId: string;
  section: number;
  /** A derived support of the chapter, rather than a section of its sheet. */
  support?: "quiz" | "cards";
};

const SUPPORT_PATHS = new Map<string, Address["support"]>([
  ["qcm", "quiz"],
  ["cartes", "cards"],
]);

/** The section of an address, from 1: anything but a number is the first. */
function sectionNumber(text: string): number {
  return /^\d+$/.test(text) ? Math.max(1, Number(text)) : 1;
}

export function parseAddress(hash: string): Address {
  const [slug = "", chapterId = "", ...rest] = hash
    .replace(/^#\/?/, "")
    .split("/");
  const tail = rest.join("/");
  const support = SUPPORT_PATHS.get(tail);
  return {
    slug,
    chapterId,
    section: sectionNumber(tail),
    ...(support && { support }),
  };
}

/** Sections of one chapter slide one way or the other, screens fade. */
function stepBetween(from: Address, to: Address): "next" | "prev" | "screen" {
  const sameChapter =
    to.chapterId !== "" &&
    from.slug === to.slug &&
    from.chapterId === to.chapterId;
  if (
    !sameChapter ||
    from.support !== to.support ||
    from.section === to.section
  ) {
    return "screen";
  }
  return to.section > from.section ? "next" : "prev";
}

/** Resolves once no loading screen is left. */
function screenReady(): Promise<void> {
  const loading = () => document.querySelector(".wait") !== null;
  if (!loading()) return Promise.resolve();
  return new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      if (loading()) return;
      observer.disconnect();
      resolve();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
}

const motionAllowed = () =>
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The address on screen. It follows the one of the window inside a view
 * transition, when the browser has them and motion is allowed.
 */
export function useHash(): string {
  const [hash, setHash] = useState(() => window.location.hash);

  useEffect(() => {
    // Every address opens at the top, "Back" included
    window.history.scrollRestoration = "manual";
    const root = document.documentElement;
    let latest = 0;

    const show = () => {
      window.scrollTo(0, 0);
      flushSync(() => setHash(window.location.hash));
    };

    const change = ({ oldURL }: HashChangeEvent) => {
      latest += 1;
      const own = latest;
      // The styles of the transition read both, see transitions.css
      root.dataset.step = stepBetween(
        parseAddress(new URL(oldURL).hash),
        parseAddress(window.location.hash),
      );
      delete root.dataset.phase;
      if (!document.startViewTransition || !motionAllowed()) {
        show();
        return;
      }
      const transition = document.startViewTransition(() => {
        // A later change shows the last address itself
        if (own !== latest) return;
        root.dataset.phase = "new";
        show();
        // The new screen is captured with its data, not its wait
        return screenReady();
      });
      // Rejected when skipped or too slow: the screen has changed anyway
      transition.ready.catch(() => {});
    };

    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);

  return hash;
}
