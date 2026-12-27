import { describe, expect, it } from "vitest";
import {
  findLayoutDefects,
  svgDefects,
} from "../../src/generation/checks/diagrams.ts";

const svg = (body: string, height = 100) =>
  `<svg viewBox="0 0 760 ${height}">${body}</svg>`;
const head = (id: string, attributes = "") =>
  `<marker id="${id}"><path d="M0 0L9 9" ${attributes}/></marker>`;

describe("svgDefects, render cost and hidden text", () => {
  it.each([
    ["a too tall frame", svg("", 2001), "hauteur"],
    ["a too long body", svg(`<g>${" ".repeat(50_000)}</g>`), "caractères"],
    [
      "an arrow head on a marker path",
      svg(`${head("a", 'marker-mid="url(#b)"')}${head("b")}`),
      "sur un marqueur",
    ],
    [
      "an arrow head inherited by a marker",
      svg(`<g marker-mid="url(#b)">${head("a")}</g>${head("b")}`),
      "sur un marqueur",
    ],
    ["a tspan outside a text", svg("<tspan>Stock</tspan>"), "mal placée"],
    ["a text in a text", svg("<text><text>Stock</text></text>"), "mal placée"],
  ])("refuses %s", (_, body, reason) => {
    expect(svgDefects(body).join()).toContain(reason);
  });

  it("accepts an arrow head on a line, at the height limit", () => {
    const body = `${head("a")}<line x2="9" marker-end="url(#a)"/>`;

    expect(svgDefects(svg(body, 2000))).toEqual([]);
  });
});

describe("findLayoutDefects (E02-REQ-10)", () => {
  const frame = (...boxes: [y: number, height: number][]) =>
    findLayoutDefects({
      width: 760,
      height: 100,
      boxes: boxes.map(([y, height], index) => ({
        text: `t${index}`,
        x: 10,
        y,
        width: 60,
        height,
      })),
    });

  it.each([
    ["above", -6],
    ["below", 86],
  ])("refuses a text %s the frame", (_, y) => {
    expect(frame([y, 20])).toEqual(["texte « t0 » hors du cadre"]);
  });

  it("accepts a quarter of a line past the frame or over another", () => {
    expect(frame([-5, 20], [10, 20])).toEqual([]);
    expect(frame([85, 20])).toEqual([]);
  });

  it("refuses lines that cover more than a quarter of each other", () => {
    expect(frame([10, 20], [24, 20])).toEqual([
      "textes « t0 » et « t1 » qui se chevauchent",
    ]);
  });
});
