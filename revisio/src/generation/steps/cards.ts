import {
  CARDS_FORMAT_VERSION,
  type CardsAnswerCard,
  cardsAnswerSchema,
  cardsRepairAnswerSchema,
  cardsReviewAnswerSchema,
  cardsSchema,
} from "../../format/cards.ts";
import { findCardDefects } from "../checks/cards.ts";
import { cardsFingerprint } from "../checks/fingerprint.ts";
import { type Derived, shape, writeDerived } from "./derived.ts";
import type { NotesInput } from "./notes.ts";
import type { Tally } from "./support.ts";

const cards: Derived<CardsAnswerCard> = {
  support: "cards",
  item: "card",
  idPrefix: "c",
  limit: { key: "maxCards", of: (config) => config.maxCards },
  answer: shape(cardsAnswerSchema, (answer) => answer.cards),
  review: shape(cardsReviewAnswerSchema, ({ defects }) =>
    defects.map(({ card, reason }) => ({ id: card, reason })),
  ),
  repair: shape(cardsRepairAnswerSchema, ({ repairs }) =>
    repairs.map(({ id, card }) => ({ id, content: card })),
  ),
  defects: findCardDefects,
  version: CARDS_FORMAT_VERSION,
  fileSchema: cardsSchema,
  fingerprint: cardsFingerprint,
  messages: {
    ignored: (chapter, reason) => `Cartes ignorées : [${chapter}], ${reason}.`,
    upToDate: (chapter) => `Cartes déjà à jour : [${chapter}]`,
    writing: ({ id, title }) =>
      `Cartes : Claude prépare les cartes de « ${title} » [${id}]…`,
    written: (path) => `Cartes écrites : ${path}`,
    reviewing: (count) => `Cartes : Claude relit ${count} carte(s)…`,
    repairing: (count) => `Cartes : Claude répare ${count} carte(s)…`,
    unknownItem: (name) =>
      `La relecture des cartes nomme une carte inconnue : « ${name} ».`,
    noValidItem: (defects) => `Aucune carte valide : ${defects}`,
  },
};

/** Writes the flashcards of the chapters from their verified notes. */
export function writeCards(input: NotesInput): Promise<Tally> {
  return writeDerived(cards, input);
}
