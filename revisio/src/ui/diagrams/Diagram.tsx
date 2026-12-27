import type { SheetDiagram } from "../notes/chapter.ts";
import { plainText } from "../notes/inline.ts";
import { Inline, Sources } from "../notes/text.tsx";
import { noBreak } from "../notes/typography.ts";

/** A diagram of the sheet: an image, which follows the theme of the system. */
export function Diagram({ diagram }: { diagram: SheetDiagram }) {
  return (
    <figure className="element diagram">
      <figcaption>
        <b>
          <Inline text={diagram.title} />
        </b>
        {diagram.correction && <span className="flag">Correction</span>}
      </figcaption>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcSet={diagram.dark} />
        <img src={diagram.light} alt={noBreak(plainText(diagram.alt))} />
      </picture>
      <Sources sources={diagram.sources} />
    </figure>
  );
}
