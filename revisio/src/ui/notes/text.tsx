import { Icon } from "../screens/Icon.tsx";
import { parseInline } from "./inline.ts";
import { noBreak } from "./typography.ts";

/** A text of the data: bold, code and French no-break spaces. */
export function Inline({ text }: { text: string }) {
  return parseInline(noBreak(text)).map((segment, index) => {
    // Segments of one text never move
    const key = index;
    if (segment.kind === "code") return <code key={key}>{segment.text}</code>;
    if (segment.kind === "bold") {
      return (
        <strong key={key}>
          <Inline text={segment.text} />
        </strong>
      );
    }
    return segment.text;
  });
}

export function Sources({ sources }: { sources: string[] }) {
  return (
    <p className="sources">
      <span className="sr">Source : </span>
      {sources.map((source) => (
        <span key={source} className="chip">
          <Icon name="slide" size={14} />
          {source}
        </span>
      ))}
    </p>
  );
}
