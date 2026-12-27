export type Segment = { kind: "plain" | "bold" | "code"; text: string };

// A bold marker touches its text and no letter or digit outside it, and none
// opens after a closing bracket, so that the powers of `x**2 + y**2` or
// `(1+r)**-n` stay as written. A run of letters alone may be followed by one, as
// in `**C**omprendre`: no power fits it. A code span inside bold is skipped.
const MARKERS =
  /`([^`]+)`|(?<![\p{L}\p{N})\]}])\*\*(?:([\p{L}\p{M}]+)\*\*(?=\p{L})|(?=\S)((?:`[^`]*`|[^`]|`(?![^`]*`))+?)(?<=\S)\*\*(?![\p{L}\p{N}]))/gsu;

/**
 * Cuts a text of the data into plain, bold and code segments. Every other
 * character, unmatched markers included, stays plain.
 */
export function parseInline(text: string): Segment[] {
  const segments: Segment[] = [];
  let end = 0;
  for (const match of text.matchAll(MARKERS)) {
    const [marked, code, inWord, bold = ""] = match;
    if (match.index > end) {
      segments.push({ kind: "plain", text: text.slice(end, match.index) });
    }
    segments.push(
      code === undefined
        ? { kind: "bold", text: inWord ?? bold }
        : { kind: "code", text: code },
    );
    end = match.index + marked.length;
  }
  if (end < text.length) {
    segments.push({ kind: "plain", text: text.slice(end) });
  }
  return segments;
}

/** The text without its markers, where no markup can be shown. */
export const plainText = (text: string): string =>
  parseInline(text)
    .map(({ kind, text }) => (kind === "bold" ? plainText(text) : text))
    .join("");
