import katex from "katex";
import type { Block } from "../../format/element.ts";
import { Icon } from "../screens/Icon.tsx";
import type { Sheet, SheetElement } from "./chapter.ts";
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

function toMathML(latex: string): string | undefined {
  try {
    // The error rendering of KaTeX has a style attribute, which the CSP blocks
    const mathML = katex.renderToString(latex, {
      displayMode: true,
      output: "mathml",
      strict: "ignore",
      trust: false,
    });
    // A few commands write a style attribute too; a quote of the LaTeX is escaped
    return mathML.replace(/\sstyle="[^"]*"/g, "");
  } catch {
    return undefined;
  }
}

function Formula({ latex }: { latex: string }) {
  const mathML = toMathML(latex);
  if (mathML === undefined) {
    return (
      // biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls
      <pre className="formula" tabIndex={0}>
        <code>{latex}</code>
      </pre>
    );
  }
  return (
    // Focusable, so that the arrow keys can scroll a wide formula
    <section
      className="formula"
      aria-label="Formule"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a region that scrolls
      tabIndex={0}
      // biome-ignore lint/security/noDangerouslySetInnerHtml: MathML written by KaTeX with `trust: false`
      dangerouslySetInnerHTML={{ __html: mathML }}
    />
  );
}

// The content of a block never moves, so its position is a stable key
function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case "paragraph":
      return (
        <p>
          <Inline text={block.text} />
        </p>
      );
    case "list":
      return (
        <ul>
          {block.items.map((item, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static content
            <li key={index}>
              <Inline text={item} />
            </li>
          ))}
        </ul>
      );
    case "table":
      return (
        // Focusable, so that the arrow keys can scroll a wide table
        <section
          className="table"
          aria-label="Tableau"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: a region that scrolls
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                {block.headers.map((header, index) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: static content
                  <th key={index}>
                    <Inline text={header} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: static content
                <tr key={index}>
                  {row.map((cell, column) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: static content
                    <td key={column}>
                      {column > 0 && (
                        // Shown on a phone only, where `th` is read, not seen
                        <span className="head" aria-hidden="true">
                          <Inline text={block.headers[column] ?? ""} />
                        </span>
                      )}
                      <Inline text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      );
    case "formula":
      return <Formula latex={block.latex} />;
    case "definition":
      return (
        <dl>
          <dt>
            <Inline text={block.term} />
          </dt>
          <dd>
            <Inline text={block.text} />
          </dd>
        </dl>
      );
    case "pitfall":
      return (
        <p className="pitfall">
          <span className="label">Piège</span> <Inline text={block.text} />
        </p>
      );
  }
}

function Sources({ sources }: { sources: string[] }) {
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

function ElementView({ element }: { element: SheetElement }) {
  switch (element.nature) {
    case "course":
      return (
        <div className="element">
          <BlockView block={element.block} />
          <Sources sources={element.sources} />
        </div>
      );
    case "complement":
      return (
        <aside className="element complement">
          <p className="label">Complément</p>
          <BlockView block={element.block} />
        </aside>
      );
    case "correction":
      return (
        <div className="element correction">
          <div className="said">
            <p className="label">Énoncé du cours</p>
            <p>
              <Inline text={element.statement} />
            </p>
            <Sources sources={element.sources} />
          </div>
          <div className="fix">
            <p className="label">Correction</p>
            <BlockView block={element.block} />
          </div>
          <p className="why">
            <b>{noBreak("Raison :")}</b> <Inline text={element.reason} />
          </p>
        </div>
      );
  }
}

export function Section({ section }: { section: Sheet["sections"][number] }) {
  return (
    <>
      <h2>
        <Inline text={section.title} />
      </h2>
      {section.elements.map((element) => (
        <ElementView key={element.id} element={element} />
      ))}
    </>
  );
}
