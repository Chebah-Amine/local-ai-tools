/**
 * A code span, kept as written, or a space before French high punctuation or
 * after an opening quote, a bold marker possibly in between.
 */
const BREAKABLE = /(`[^`]+`)| (?=(?:\*\*)?[:;!?»%→])|(?<=«(?:\*\*)?) /g;

/**
 * Keeps a punctuation mark on the line of its word. Takes the whole text of the
 * data, before it is cut into segments; never a formula.
 */
export const noBreak = (text: string) =>
  text.replace(BREAKABLE, (_, code?: string) => code ?? "\u00a0");
