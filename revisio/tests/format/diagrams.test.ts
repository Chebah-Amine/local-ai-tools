import { XMLValidator } from "fast-xml-parser";
import { describe, expect, it } from "vitest";
import { DESIGN } from "../../src/format/design.ts";
import {
  DIAGRAM_CLASSES,
  diagramsAnswerSchema,
  notesHash,
  wrapDiagram,
} from "../../src/format/diagrams.ts";
import type { Notes } from "../../src/format/notes.ts";
import {
  findDiagramDefects,
  svgDefects,
} from "../../src/generation/checks/diagrams.ts";

const svg = (body: string, root = 'viewBox="0 0 760 200"') =>
  `<svg ${root}>${body}</svg>`;

const full = svg(
  `<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto" markerUnits="strokeWidth"><path class="head" d="M0 0 L10 5 L0 10 Z"/></marker></defs>
  <g transform="translate(10, 20) rotate(-5)">
    <rect class="box" x="0" y="0" width="100" height="40" rx="9"/>
    <circle class="soft" cx="200" cy="20" r="18.5"/>
    <ellipse class="dashed" cx="300" cy="20" rx="30" ry="18"/>
    <line x1="100" y1="20" x2="180" y2="20" marker-end="url(#a)"/>
    <polyline class="line" points="0,80 50,60 100,90"/>
    <polygon class="accent" points="0,0 10,0 5,8"/>
    <text class="on-accent strong" x="5" y="25" text-anchor="middle" dominant-baseline="central">A &lt; B &#38; &#x41; <tspan class="label" dx="4" dy="2">+</tspan></text>
  </g>`,
  'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 200"',
);

describe("closed list of the SVG (E02-REQ-08)", () => {
  it("accepts every allowed tag, attribute and class", () => {
    expect(svgDefects(full)).toEqual([]);
  });

  it.each<[string, string]>([
    ["script", svg("<script>alert(1)</script>")],
    ["style", svg("<style>rect{fill:red}</style>")],
    ["foreignObject", svg("<foreignObject/>")],
    ["image", svg('<image x="0" y="0"/>')],
    ["a link", svg('<a href="https://example.org"><rect/></a>')],
    ["href", svg('<rect href="#a"/>')],
    ["xlink:href", svg('<rect xlink:href="#a"/>')],
    ["onload", svg('<rect onload="alert(1)"/>')],
    ["onload on the root", svg("", 'viewBox="0 0 760 9" onload="x()"')],
    ["fill", svg('<rect fill="red"/>')],
    ["stroke", svg('<rect stroke="red"/>')],
    ["a style attribute", svg('<rect style="fill:red"/>')],
    ["font-family", svg('<text font-family="serif">A</text>')],
    ["an unknown class", svg('<rect class="box other"/>')],
    ["the background class", svg('<rect class="bg"/>')],
    ["an external url", svg('<line marker-end="url(https://x.org/a.svg#a)"/>')],
    ["an url in a path", svg('<path d="url(#a)"/>')],
    ["an id on a shape", svg('<rect id="a"/>')],
    ["a length with a unit", svg('<rect width="10px"/>')],
    ["a nested svg", svg('<svg viewBox="0 0 760 9"/>')],
    ["text outside <text>", svg("<g>mot</g>")],
    ["a DOCTYPE", `<!DOCTYPE svg>${svg("<rect/>")}`],
    ["a comment", svg("<!-- note -->")],
    ["a CDATA section", svg("<text><![CDATA[a]]></text>")],
    ["a processing instruction", svg('<?xml-stylesheet href="a.css"?>')],
    ["an undeclared entity", svg("<text>&nbsp;</text>")],
    ["a lone ampersand", svg("<text>a & b</text>")],
    ["a forbidden character reference", svg("<text>&#0;</text>")],
    ["a control character", svg("<text>\u0001</text>")],
    ["a < in an attribute", svg('<rect x="<"/>')],
    ["]]> in a text", svg("<text>]]></text>")],
    ["an unclosed tag", svg("<g><rect/>")],
    ["crossed tags", svg("<g><text></g></text>")],
    ["a repeated attribute", svg('<rect x="1" x="2"/>')],
    ["an unquoted attribute", svg("<rect x=1/>")],
    ["an attribute without value", svg("<rect x/>")],
    ["two roots", `${svg("<rect/>")}${svg("<rect/>")}`],
    ["another root", "<g/>"],
    ["a text after the root", `${svg("<rect/>")}fin`],
    ["a stray = in a tag", svg('<rect x="1" =/>')],
    ["a reserved name", svg('<rect __proto__="1"/>')],
    ["a second root after the first", svg("<g/></svg><svg>")],
    ["a class on a group", svg('<g class="accent"><rect/></g>')],
    ["a class on a marker", svg('<marker id="a" class="head"/>')],
    ["a missing marker", svg('<line marker-end="url(#a)"/>')],
    ["a repeated marker", svg('<marker id="a"/><marker id="a"/>')],
    ["no viewBox", "<svg><rect/></svg>"],
    ["another width", svg("<rect/>", 'viewBox="0 0 800 200"')],
    ["a width on the root", svg("", 'viewBox="0 0 760 9" width="760"')],
    ["another namespace", svg("", 'viewBox="0 0 760 9" xmlns="urn:x"')],
  ])("refuses %s", (_, body) => {
    expect(svgDefects(body)).not.toEqual([]);
  });

  it("refuses an unknown element and a complement (E02-REQ-07)", () => {
    const notes = {
      formatVersion: 1,
      sections: [
        {
          title: "S",
          elements: [
            {
              id: "e1",
              nature: "complement",
              block: { kind: "paragraph", text: "T" },
            },
          ],
        },
      ],
    } satisfies Notes;
    const diagram = { title: "T", idea: "I", alt: "A", svg: svg("<rect/>") };

    expect(
      findDiagramDefects(
        [{ ...diagram, id: "d1", elements: ["e1", "e9"] }],
        notes,
      ),
    ).toEqual([
      "d1 : élément « e1 » : un Complément ne se cite pas.",
      "d1 : élément inconnu « e9 ».",
    ]);
  });
});

describe("answer of Claude (E02-REQ-05, E02-REQ-06)", () => {
  const diagram = {
    title: "T",
    idea: "I",
    alt: "A",
    elements: ["e1"],
    svg: "<svg/>",
  };
  const accepts = (diagrams: object[]) =>
    diagramsAnswerSchema(2).safeParse({ diagrams }).success;

  it("takes one diagram up to the maximum", () => {
    expect(accepts([diagram])).toBe(true);
    expect(accepts([diagram, diagram])).toBe(true);
    expect(accepts([])).toBe(false);
    expect(accepts([diagram, diagram, diagram])).toBe(false);
  });

  it.each(Object.keys(diagram))("needs its %s", (key) => {
    expect(accepts([{ ...diagram, [key]: undefined }])).toBe(false);
  });

  it("needs a cited element", () => {
    expect(accepts([{ ...diagram, elements: [] }])).toBe(false);
  });
});

describe("notesHash", () => {
  const notes = (document: string, text: string): Notes => ({
    formatVersion: 1,
    sections: [
      {
        title: "S",
        elements: [
          {
            id: "e1",
            nature: "course",
            block: { kind: "paragraph", text },
            sources: [{ document, location: "slide", slide: "a" }],
          },
        ],
      },
    ],
  });

  it("follows the content, not the name of the document", async () => {
    const hash = await notesHash(notes("a.pptx", "Un"));

    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(await notesHash(notes("b.pptx", "Un"))).toBe(hash);
    expect(await notesHash(notes("a.pptx", "Deux"))).not.toBe(hash);
  });
});

describe("wrapDiagram (E02-REQ-09)", () => {
  it.each([
    [1, "light", ""],
    [6, "light", ""],
    [1, "dark", "-dark"],
    [6, "dark", "-dark"],
  ] as const)("styles hue %i in %s", (hue, theme, suffix) => {
    const wrapped = wrapDiagram(full, hue, theme);
    const colors = DESIGN.colors as Record<string, string>;

    expect(XMLValidator.validate(wrapped)).toBe(true);
    expect(wrapped).toMatch(
      /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 760 200" width="760" height="200"><style>/,
    );
    expect(wrapped).toContain('<rect class="bg" width="760" height="200"/>');
    expect(wrapped).toContain('<text class="on-accent strong"');
    for (const [name, fill] of [
      ["label", "mute"],
      ["on-accent", "field-ink"],
    ]) {
      expect(wrapped).toContain(
        `:is(text,tspan).${name}{fill:${colors[`${fill}${suffix}`]}}`,
      );
    }
    expect(wrapped).toContain(DESIGN.typography.diagram.fontFamily);
    for (const name of ["bg", "ink", `chapter-${hue}`, `chapter-${hue}-tint`]) {
      expect(wrapped).toContain(colors[`${name}${suffix}`]);
    }
    const allowed = new Set(Object.values(colors));
    for (const [used] of wrapped.matchAll(/#[0-9a-f]{6}\b/g)) {
      expect(allowed).toContain(used);
    }
    for (const name of DIAGRAM_CLASSES) {
      expect(wrapped).toContain(`.${name}`);
    }
  });
});
