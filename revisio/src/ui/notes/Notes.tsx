import katex from "katex";
import type { Block } from "../../format/element.ts";
import type { Sheet, SheetElement } from "./chapter.ts";
import { parseInline } from "./inline.ts";

function Inline({ text }: { text: string }) {
  return parseInline(text).map((segment, index) => {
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
      <pre className="formula">
        <code>{latex}</code>
      </pre>
    );
  }
  return (
    <div
      className="formula"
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
        <div className="table">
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
                      <Inline text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
  return <p className="sources">Source : {sources.join(" ; ")}</p>;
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
          <p className="label">Énoncé du cours</p>
          <p>
            <Inline text={element.statement} />
          </p>
          <Sources sources={element.sources} />
          <div className="fix">
            <p className="label">Correction</p>
            <BlockView block={element.block} />
            <p>
              Raison : <Inline text={element.reason} />
            </p>
          </div>
        </div>
      );
  }
}

export function Notes({ sheet }: { sheet: Sheet }) {
  return (
    <article className="sheet">
      {sheet.removals === "unknown" ? (
        <p className="removals">Nombre d'éléments retirés inconnu.</p>
      ) : (
        sheet.removals > 0 && (
          <p className="removals">
            {sheet.removals} élément(s) retiré(s) de cette fiche, faute d'avoir
            passé la relecture.
          </p>
        )
      )}
      {sheet.sections.map((section, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static content
        <section key={index}>
          <h3>
            <Inline text={section.title} />
          </h3>
          {section.elements.map((element) => (
            <ElementView key={element.id} element={element} />
          ))}
        </section>
      ))}
    </article>
  );
}
