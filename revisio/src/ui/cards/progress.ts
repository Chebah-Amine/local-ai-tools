import { z } from "zod";
import { progressKey, readStored, writeStored } from "../progress.ts";
import { newSession, type Session } from "./session.ts";

const index = z.int().min(0);

const storedSchema = z.strictObject({
  /** `dataHash` of the cards the judgments were given to. */
  cards: z.string(),
  judged: z.array(z.boolean().nullable()),
  series: z.array(index).min(1),
  done: index,
});

const key = (slug: string, chapterId: string) =>
  progressKey(slug, chapterId, "cards");

/** Whether a series can be followed to its end, then counted over all cards. */
function isSound({ judged, series, done }: Session): boolean {
  const left = new Set(series.slice(done));
  return (
    done <= series.length &&
    new Set(series).size === series.length &&
    series.every((card) => card < judged.length) &&
    judged.every((judgment, card) => judgment !== null || left.has(card))
  );
}

/**
 * The stored session of these `total` cards; a new one when there is none to
 * trust.
 */
export function loadSession(
  slug: string,
  chapterId: string,
  hash: string,
  total: number,
): Session {
  const stored = readStored(key(slug, chapterId), storedSchema);
  if (stored?.cards !== hash || stored.judged.length !== total) {
    return newSession(total);
  }
  const { judged, series, done } = stored;
  const session = { judged, series, done };
  return isSound(session) ? session : newSession(total);
}

export function saveSession(
  slug: string,
  chapterId: string,
  hash: string,
  session: Session,
): void {
  writeStored(key(slug, chapterId), { cards: hash, ...session });
}
