import { XMLParser, XMLValidator } from "fast-xml-parser";
import {
  DIAGRAM_CLASSES,
  DIAGRAM_WIDTH,
  type Diagram,
} from "../../format/diagrams.ts";
import type { Notes } from "../../format/notes.ts";
import type { TextBox } from "../ports.ts";

const NUMBER = String.raw`[+-]?(?:\d+(?:\.\d+)?|\.\d+)`;
const number = new RegExp(`^${NUMBER}$`);
const numbers = /^[\d\s,.eE+-]+$/;
const name = /^[A-Za-z][\w-]*$/;
const reference = /^url\(#[A-Za-z][\w-]*\)$/;
const classes = DIAGRAM_CLASSES.join("|");

/** The attributes a diagram may use, each with the form of its value. */
const ATTRIBUTES = new Map<string, RegExp>([
  ...[
    "x",
    "y",
    "x1",
    "y1",
    "x2",
    "y2",
    "cx",
    "cy",
    "r",
    "rx",
    "ry",
    "dx",
    "dy",
    "width",
    "height",
    "refX",
    "refY",
    "markerWidth",
    "markerHeight",
  ].map((key): [string, RegExp] => [key, number]),
  ["d", /^[MmZzLlHhVvCcSsQqTtAaEe\d\s,.+-]+$/],
  ["points", numbers],
  [
    "transform",
    /^\s*(?:(?:translate|scale|rotate|skewX|skewY|matrix)\([\d\s,.eE+-]+\)[\s,]*)+$/,
  ],
  ["text-anchor", /^(?:start|middle|end)$/],
  ["dominant-baseline", /^(?:auto|middle|central|hanging|alphabetic)$/],
  ["orient", new RegExp(`^(?:auto|auto-start-reverse|${NUMBER})$`)],
  ["markerUnits", /^(?:strokeWidth|userSpaceOnUse)$/],
  ["marker-start", reference],
  ["marker-mid", reference],
  ["marker-end", reference],
  ["class", new RegExp(`^\\s*(?:(?:${classes})(?:\\s+|$))+$`)],
]);

const TAGS = new Set([
  "g",
  "defs",
  "marker",
  "path",
  "line",
  "polyline",
  "polygon",
  "rect",
  "circle",
  "ellipse",
  "text",
  "tspan",
]);
const TEXT_TAGS = new Set(["text", "tspan"]);

// Far above a real diagram: beyond, the render fails or never ends
const MAX_HEIGHT = 2000;
const MAX_SOURCE_LENGTH = 50_000;

const viewBox = new RegExp(`^0 0 ${DIAGRAM_WIDTH} [1-9]\\d*(?:\\.\\d+)?$`);
const ROOT = new Map<string, RegExp>([
  ["viewBox", viewBox],
  ["xmlns", /^http:\/\/www\.w3\.org\/2000\/svg$/],
]);
// A class styles the element that draws, not what holds it
const HOLDER = new Map([...ATTRIBUTES].filter(([key]) => key !== "class"));
const MARKER = new Map<string, RegExp>([
  ...HOLDER,
  ["id", name],
  ["viewBox", numbers],
]);

// A start or end tag written as XML requires
const SPACE = String.raw`[ \t\r\n]`;
const XML_NAME = String.raw`[A-Za-z_:][\w.:-]*`;
const VALUE = `(?:"[^"<]*"|'[^'<]*')`;
const TAG = new RegExp(
  `</${XML_NAME}${SPACE}*>|<${XML_NAME}(?:${SPACE}+${XML_NAME}${SPACE}*=${SPACE}*${VALUE})*${SPACE}*/?>`,
  "g",
);

// What XML 1.0 allows as a character
const isXmlCharacter = (code: number) =>
  code === 0x9 ||
  code === 0xa ||
  code === 0xd ||
  (code >= 0x20 && code <= 0xd7ff) ||
  (code >= 0xe000 && code <= 0xfffd) ||
  (code >= 0x10000 && code <= 0x10ffff);

/**
 * What the XML library lets through and a browser refuses, plus what a diagram
 * never needs: declarations, comments and CDATA sections.
 */
function sourceDefect(svg: string): string | undefined {
  if (/<[!?]/.test(svg)) return "déclaration, commentaire ou CDATA interdit";
  if (![...svg].every((char) => isXmlCharacter(char.codePointAt(0) ?? 0))) {
    return "caractère interdit en XML";
  }
  if (svg.includes("]]>")) return "« ]]> » interdit";
  for (const [entity, decimal, hexadecimal] of svg.matchAll(
    /&(?:amp|lt|gt|quot|apos|#(\d+)|#x([\da-fA-F]+));|&/g,
  )) {
    if (entity === "&") return "entité non déclarée ou « & » isolé";
    const code = decimal
      ? Number(decimal)
      : hexadecimal
        ? Number.parseInt(hexadecimal, 16)
        : undefined;
    if (code !== undefined && !isXmlCharacter(code)) {
      return "référence de caractère interdite";
    }
  }
  if (!svg.startsWith("<svg") || !/<\/svg\s*>$/.test(svg)) {
    return "le schéma doit être un seul élément <svg>";
  }
  // The library accepts some tags a browser refuses, such as `<g =>`
  if (svg.replace(TAG, "").includes("<")) return "XML mal formé : balise";
  const valid = XMLValidator.validate(svg);
  return valid === true ? undefined : `XML mal formé : ${valid.err.msg}`;
}

type XmlNode = Record<string, unknown> & { ":@"?: Record<string, string> };

const parser = new XMLParser({
  preserveOrder: true,
  ignoreAttributes: false,
  attributeNamePrefix: "",
  parseTagValue: false,
  parseAttributeValue: false,
  processEntities: false,
  trimValues: false,
});

function nodeDefects(nodes: XmlNode[], parent: string): string[] {
  return nodes.flatMap((node) => {
    const tag = Object.keys(node).find((key) => key !== ":@") ?? "";
    if (tag === "#text") {
      const written = String(node[tag]).trim();
      return written && !TEXT_TAGS.has(parent)
        ? [`texte hors de <text> dans <${parent}>`]
        : [];
    }
    const isRoot = parent === "";
    if (isRoot ? tag !== "svg" : !TAGS.has(tag)) {
      return [`balise <${tag}> interdite`];
    }
    // Written there, the characters are never drawn
    if (
      (tag === "tspan" && !TEXT_TAGS.has(parent)) ||
      (tag === "text" && TEXT_TAGS.has(parent))
    ) {
      return [`balise <${tag}> mal placée dans <${parent}>`];
    }
    const allowed = isRoot
      ? ROOT
      : tag === "marker"
        ? MARKER
        : tag === "g" || tag === "defs"
          ? HOLDER
          : ATTRIBUTES;
    const attributes = Object.entries(node[":@"] ?? {}).flatMap(
      ([key, value]) => {
        const form = allowed.get(key);
        if (!form) return [`attribut « ${key} » interdit sur <${tag}>`];
        return form.test(value)
          ? []
          : [`valeur refusée pour « ${key} » sur <${tag}>`];
      },
    );
    if (isRoot && node[":@"]?.viewBox === undefined) {
      attributes.push("viewBox manquant sur <svg>");
    }
    return [...attributes, ...nodeDefects(node[tag] as XmlNode[], tag)];
  });
}

const elementsOf = (nodes: XmlNode[]): XmlNode[] =>
  nodes.flatMap((node) => [
    node,
    ...Object.entries(node).flatMap(([key, value]) =>
      key !== ":@" && Array.isArray(value)
        ? elementsOf(value as XmlNode[])
        : [],
    ),
  ]);

/** An arrow head that names no marker, or two, silently disappears or changes. */
function markerDefects(nodes: XmlNode[]): string[] {
  const elements = elementsOf(nodes);
  const ids = elements.flatMap((node) =>
    "marker" in node ? [node[":@"]?.id] : [],
  );
  const repeated = ids.filter((id, index) => id && ids.indexOf(id) !== index);
  const missing = elements.flatMap((node) =>
    Object.entries(node[":@"] ?? {}).flatMap(([key, value]) => {
      if (!key.startsWith("marker-") || !reference.test(value)) return [];
      const id = value.slice("url(#".length, -1);
      return ids.includes(id) ? [] : [id];
    }),
  );
  return [
    ...repeated.map((id) => `marqueur « ${id} » défini deux fois`),
    ...missing.map((id) => `marqueur « ${id} » introuvable`),
  ];
}

/**
 * Arrow heads that carry arrow heads make the render time grow without bound.
 * Markers inherit, so no `marker-*` is allowed on, in or around a `marker`.
 */
function nestsMarkers(
  nodes: XmlNode[],
  inMarker = false,
  underReference = false,
): boolean {
  return nodes.some((node) => {
    const tag = Object.keys(node).find((key) => key !== ":@") ?? "";
    if (tag === "#text") return false;
    const marker = tag === "marker";
    const refers = Object.keys(node[":@"] ?? {}).some((key) =>
      key.startsWith("marker-"),
    );
    if (((inMarker || marker) && refers) || (marker && underReference)) {
      return true;
    }
    return nestsMarkers(
      node[tag] as XmlNode[],
      inMarker || marker,
      underReference || refers,
    );
  });
}

/** Why a diagram body is outside the closed list; empty when it is inside. */
export function svgDefects(svg: string): string[] {
  const source = svg.trim();
  if (source.length > MAX_SOURCE_LENGTH) {
    return [`SVG de plus de ${MAX_SOURCE_LENGTH} caractères`];
  }
  const defect = sourceDefect(source);
  if (defect) return [defect];
  let nodes: XmlNode[];
  try {
    nodes = parser.parse(source) as XmlNode[];
  } catch (error) {
    // The parser refuses some names, such as `__proto__`
    return [`XML refusé : ${String(error)}`];
  }
  const height = Number(
    /viewBox\s*=\s*["']0 0 \d+ ([\d.]+)["']/.exec(source)?.[1],
  );
  return [
    ...nodeDefects(nodes, ""),
    ...(height > MAX_HEIGHT ? [`hauteur de plus de ${MAX_HEIGHT}`] : []),
    ...markerDefects(nodes),
    ...(nestsMarkers(nodes) ? ["pointe de flèche sur un marqueur"] : []),
  ];
}

/**
 * The defects of each diagram, prefixed with its identifier: citations of the
 * notes, then the body.
 */
export function findDiagramDefects(
  diagrams: (Diagram & { id: string })[],
  { sections }: Notes,
): string[] {
  const natures = new Map(
    sections
      .flatMap((section) => section.elements)
      .map((element) => [element.id, element.nature]),
  );
  return diagrams.flatMap(({ id, elements, svg }) => {
    const citations = elements.flatMap((element) => {
      const nature = natures.get(element);
      if (!nature) return [`élément inconnu « ${element} »`];
      return nature === "complement"
        ? [`élément « ${element} » : un Complément ne se cite pas`]
        : [];
    });
    return [...citations, ...svgDefects(svg)].map(
      (defect) => `${id} : ${defect}.`,
    );
  });
}

/** Rounding of the measures, in units of the frame. */
const SLACK = 1;
/**
 * The box of a line is taller than its letters: this share of its height may go
 * past the frame or cover another line.
 */
const VERTICAL_SHARE = 0.25;

/** The texts of a render that leave the frame or cover one another. */
export function findLayoutDefects({
  width,
  height,
  boxes,
}: {
  width: number;
  height: number;
  boxes: TextBox[];
}): string[] {
  const outside = boxes.flatMap((box) => {
    const vertical = box.height * VERTICAL_SHARE;
    const inside =
      box.x >= -SLACK &&
      box.x + box.width <= width + SLACK &&
      box.y >= -vertical &&
      box.y + box.height <= height + vertical;
    return inside ? [] : [`texte « ${box.text} » hors du cadre`];
  });
  const overlapping = boxes.flatMap((box, index) =>
    boxes.slice(index + 1).flatMap((other) => {
      const across =
        Math.min(box.x + box.width, other.x + other.width) -
        Math.max(box.x, other.x);
      const down =
        Math.min(box.y + box.height, other.y + other.height) -
        Math.max(box.y, other.y);
      const covered =
        across > SLACK &&
        down > Math.min(box.height, other.height) * VERTICAL_SHARE;
      return covered
        ? [`textes « ${box.text} » et « ${other.text} » qui se chevauchent`]
        : [];
    }),
  );
  return [...outside, ...overlapping];
}
