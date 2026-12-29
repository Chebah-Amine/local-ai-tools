import { CARD_LIMITS, type CardsAnswerCard } from "../../format/cards.ts";
import type { Notes } from "../../format/notes.ts";
import { citationDefects, shownText, textDefect } from "./citations.ts";

/**
 * What the code refuses on one card, each prefixed with its identifier.
 * `sound` holds the other cards found without defect.
 */
export function findCardDefects(
  id: string,
  { front, back, elements }: CardsAnswerCard,
  sheet: Notes,
  sound: CardsAnswerCard[],
): string[] {
  const defects = [
    textDefect(front, CARD_LIMITS.front, "recto"),
    textDefect(back, CARD_LIMITS.back, "verso"),
  ].filter((defect) => defect !== undefined);
  const shown = shownText(front);
  if (sound.some((card) => shownText(card.front) === shown)) {
    defects.push("même recto qu'une autre carte");
  }
  defects.push(...citationDefects(elements, sheet));
  return defects.map((defect) => `${id} : ${defect}.`);
}
