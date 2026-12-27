import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Block } from "../../src/format/element.ts";
import type { SheetElement } from "../../src/ui/notes/chapter.ts";
import { Section } from "../../src/ui/notes/Notes.tsx";

const render = (elements: SheetElement[], title = "Section") =>
  renderToStaticMarkup(
    createElement(Section, { section: { title, elements } }),
  );

/** The visible text of the source chips, one entry per chip. */
const chips = (markup: string) =>
  [...markup.matchAll(/<span class="chip"><svg.*?<\/svg>([^<]*)<\/span>/g)].map(
    ([, label]) => label,
  );

const course = (block: Block): SheetElement => ({
  id: "e1",
  nature: "course",
  block,
  sources: ["diapo 4", "notes de la diapo 4"],
});

describe("Section", () => {
  it("shows a diagram after its element, named and sourced", () => {
    const diagram = {
      id: "d1",
      title: "La boucle",
      alt: "Une **boucle** : deux `flux`",
      sources: ["diapo 5"],
      correction: true,
      light: "data:light",
      dark: "data:dark",
    };
    const block = { kind: "paragraph" as const, text: "Avant." };

    const markup = render([
      { ...course(block), diagrams: [diagram] },
      { ...course(block), id: "e2" },
    ]);

    expect(markup).toMatch(
      /Avant\..*<figure.*La boucle.*Correction.*<source[^>]*dark[^>]*data:dark.*<img[^>]*alt="Une boucle\u00a0: deux flux".*diapo 5.*<\/figure>.*Avant\./,
    );
  });

  it.each<[Block, string]>([
    [{ kind: "paragraph", text: "Un **mot**." }, "<strong>mot</strong>"],
    [{ kind: "paragraph", text: "**`x`**" }, "<strong><code>x</code></strong>"],
    [{ kind: "list", items: ["un", "deux"] }, "<li>deux</li>"],
    [{ kind: "table", headers: ["A"], rows: [["`b`"]] }, "<code>b</code>"],
    [{ kind: "definition", term: "Stock", text: "Réserve." }, "<dt>Stock</dt>"],
    [{ kind: "pitfall", text: "Attention." }, "Piège</span> Attention."],
    [{ kind: "formula", latex: "\\frac{a}{b}" }, "<mfrac>"],
  ])("shows a block %j with its sources", (block, expected) => {
    const markup = render([course(block)]);

    expect(markup).toContain(expected);
    expect(markup).toContain('<span class="sr">Source : </span>');
    expect(chips(markup)).toEqual(["diapo 4", "notes de la diapo 4"]);
  });

  it("shows the LaTeX of a formula KaTeX refuses", () => {
    const markup = render([course({ kind: "formula", latex: "\\frac{" })]);

    expect(markup).toContain("<code>\\frac{</code>");
    expect(markup).not.toContain("<math");
    expect(markup).not.toContain("style=");
  });

  it("writes no style attribute, which the CSP would block", () => {
    const markup = render([course({ kind: "formula", latex: "\\pmb{x}" })]);

    expect(markup).toContain("<math");
    expect(markup).not.toContain(" style=");
  });

  it("makes no link from a formula", () => {
    const latex = "\\href{https://example.org}{x}";

    expect(render([course({ kind: "formula", latex })])).not.toContain("href=");
  });

  it("boxes a complement apart, without source", () => {
    const markup = render([
      {
        id: "e1",
        nature: "complement",
        block: { kind: "paragraph", text: "Ajout." },
      },
    ]);

    expect(markup).toMatch(/<aside[^>]*>.*Complément.*Ajout\..*<\/aside>/);
    expect(markup).not.toContain("Source");
  });

  it("keeps the statement of the course beside its correction", () => {
    const markup = render([
      {
        id: "e1",
        nature: "correction",
        statement: "Énoncé faux.",
        sources: ["diapo 2"],
        reason: "Signe inversé.",
        block: { kind: "paragraph", text: "Énoncé juste." },
      },
    ]);

    expect(markup).toMatch(
      /Énoncé faux\..*diapo 2.*Correction.*Énoncé juste\..*Signe inversé\./,
    );
  });

  it("keeps punctuation with its word, outside code and formulas", () => {
    const markup = render(
      [course({ kind: "paragraph", text: "« Oui » : 5 % `a ? b : c`" })],
      "Flux : entrée → sortie",
    );

    expect(markup).toContain("«\u00a0Oui\u00a0»\u00a0: 5\u00a0% ");
    expect(markup).toContain("<code>a ? b : c</code>");
    expect(markup).toContain("Flux\u00a0: entrée\u00a0→ sortie");
    expect(
      render([course({ kind: "formula", latex: "\\frac{ : }" })]),
    ).toContain("<code>\\frac{ : }</code>");
  });

  it("shows HTML of the data as text, without creating an element", () => {
    const hostile = "<img src=x onerror=alert(1)>";
    const markup = render(
      [
        course({ kind: "paragraph", text: `**${hostile}** \`${hostile}\`` }),
        {
          id: "e2",
          nature: "correction",
          statement: hostile,
          sources: [hostile],
          reason: hostile,
          block: { kind: "table", headers: [hostile], rows: [[hostile]] },
        },
      ],
      hostile,
    );

    expect(markup).not.toContain("<img");
    expect(markup).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });
});
