import { z } from "zod";

export const CARDS_FORMAT_VERSION = 1;

/** Longest texts a published card may hold, in characters. */
export const CARD_LIMITS = {
  front: 200,
  back: 300,
} as const;

const text = z.string().min(1);

/**
 * A card as Claude writes it. Its shape is loose: a bad card is a defect
 * repaired alone, not a reason to refuse the whole answer.
 */
const answerCard = z.strictObject({
  front: z.string(),
  back: z.string(),
  /** Identifiers of the elements of the notes it comes from. */
  elements: z.array(z.string()),
});

/** What Claude answers for the cards of one chapter. */
export const cardsAnswerSchema = z.strictObject({
  cards: z.array(answerCard).min(1),
});

/** What Claude answers when it proofreads cards: the faulty ones only. */
export const cardsReviewAnswerSchema = z.strictObject({
  defects: z.array(z.strictObject({ card: text, reason: text })),
});

/** What Claude answers when it rewrites the faulty cards. */
export const cardsRepairAnswerSchema = z.strictObject({
  repairs: z.array(z.strictObject({ id: text, card: answerCard })),
});

const card = z.strictObject({
  id: text,
  front: text.max(CARD_LIMITS.front),
  back: text.max(CARD_LIMITS.back),
  elements: z.array(text).min(1),
});

/** `content/<course-slug>/<chapter-id>/cards.json`. */
export const cardsSchema = z.strictObject({
  formatVersion: z.literal(CARDS_FORMAT_VERSION),
  /** `notesHash` of the notes the cards come from. */
  notes: text,
  cards: z.array(card).min(1),
});

export type CardsAnswerCard = z.infer<typeof answerCard>;
export type Cards = z.infer<typeof cardsSchema>;
