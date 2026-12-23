import type { Draft } from "./align.ts";

/** Where Claude puts the added slides of a run, from `firstSlide` on. */
export type Part = {
  run: number;
  firstSlide: number;
  chapter?: string | undefined;
  title?: string | undefined;
};

/** What the answer is checked against for one run of added slides. */
export type PlacementTarget = {
  run: number;
  /** Positions of the added slides, in order. */
  positions: number[];
  previous: string | undefined;
  next: string | undefined;
  empty: string[];
};

/** Defects of the placement that Claude proposes for the added slides. */
export function findPlacementDefects(
  parts: Part[],
  targets: PlacementTarget[],
): string[] {
  const defects = [...new Set(parts.map((part) => part.run))]
    .filter((run) => !targets.some((target) => target.run === run))
    .map((run) => `Suite ${run} : inconnue.`);
  const revived = new Set<string>();

  for (const { run, positions, previous, next, empty } of targets) {
    const own = parts.filter((part) => part.run === run);
    if (own[0]?.firstSlide !== positions[0]) {
      defects.push(
        `Suite ${run} : la première partie doit commencer à la diapo ${positions[0]}.`,
      );
    }
    const served = new Set<string>();
    let last = 0;
    own.forEach(({ firstSlide, chapter, title }, index) => {
      const name = `Suite ${run}, diapo ${firstSlide}`;
      if (!positions.includes(firstSlide)) {
        defects.push(`${name} : cette diapo n'est pas dans la suite.`);
      } else if (firstSlide <= last) {
        defects.push(`${name} : la coupure n'est pas croissante.`);
      }
      last = firstSlide;

      if ((chapter === undefined) === (title === undefined)) {
        defects.push(`${name} : donnez soit \`chapter\`, soit \`title\`.`);
      } else if (title !== undefined && !title.trim()) {
        defects.push(`${name} : titre vide.`);
      }
      if (chapter === undefined) return;

      if (![previous, next, ...empty].includes(chapter)) {
        defects.push(`${name} : « ${chapter} » n'est pas un candidat.`);
      }
      if (chapter === previous && index > 0) {
        defects.push(`${name} : « ${chapter} » ne peut être qu'en tête.`);
      }
      if (chapter === next && index < own.length - 1) {
        defects.push(`${name} : « ${chapter} » ne peut être qu'en queue.`);
      }
      // A neighbour may grow on both sides; an empty chapter comes back once
      if (served.has(chapter) || revived.has(chapter)) {
        defects.push(`${name} : « ${chapter} » est servi deux fois.`);
      }
      served.add(chapter);
      if (empty.includes(chapter)) revived.add(chapter);
    });
  }
  return defects;
}

/**
 * The former chapter whose identifier each new chapter takes back: the largest
 * number of shared slides first, each former chapter once.
 */
export function matchByOverlap(
  chapters: { slides: string[] }[],
  former: Draft[],
): Map<number, Draft> {
  const pairs = former.flatMap((draft) => {
    const members = new Set(draft.members);
    return chapters.flatMap(({ slides }, index) => {
      const shared = slides.filter((id) => members.has(id)).length;
      return shared > 0 ? [{ index, draft, shared }] : [];
    });
  });
  pairs.sort((a, b) => b.shared - a.shared);
  const matches = new Map<number, Draft>();
  const taken = new Set<Draft>();
  for (const { index, draft } of pairs) {
    if (matches.has(index) || taken.has(draft)) continue;
    matches.set(index, draft);
    taken.add(draft);
  }
  return matches;
}
