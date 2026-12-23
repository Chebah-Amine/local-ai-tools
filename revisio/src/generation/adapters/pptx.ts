import { createHash } from "node:crypto";
import { posix } from "node:path";
import { XMLParser } from "fast-xml-parser";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

export type Slide = {
  position: number;
  title: string;
  text: string;
  notes: string;
  hidden: boolean;
  fingerprint: string;
};

export type ReadResult =
  | { ok: true; value: Slide[] }
  | { ok: false; error: { code: "unreadable-pptx"; message: string } };

// Shape of one node of fast-xml-parser in `preserveOrder` mode
type XmlNode = { [name: string]: unknown };
type Attributes = Record<string, string>;
type Relationship = { type: string; target: string; external: boolean };

const parser = new XMLParser({
  preserveOrder: true,
  ignoreAttributes: false,
  attributeNamePrefix: "",
  parseTagValue: false,
  trimValues: false,
  // Also decodes numeric character references
  htmlEntities: true,
  // The default limit on expanded length is too low for a text-heavy slide
  processEntities: { maxExpandedLength: Number.POSITIVE_INFINITY },
});

// Slide number, date and footer: printed on the slide, but not its content
const SKIPPED_PLACEHOLDERS = new Set(["sldNum", "dt", "ftr"]);
const TITLE_PLACEHOLDERS = new Set(["title", "ctrTitle"]);
// Editing state that PowerPoint rewrites without any change of content
const VOLATILE_ATTRIBUTES = new Set(["dirty", "err", "smtClean", "relId"]);
const TEXT_ELEMENTS = new Set(["a:t", "m:t"]);
// PowerPoint adds, drops or renumbers what follows when it first re-saves a
// presentation exported by another application, such as Google Slides
const RENUMBERED_ID_ELEMENTS = new Set(["p:cNvPr", "a:stCxn", "a:endCxn"]);
const OPTIONAL_LISTS = new Set(["a:avLst", "a:gdLst", "a:ahLst", "a:cxnLst"]);

function nameOf(node: XmlNode): string {
  return Object.keys(node).find((key) => key !== ":@") ?? "";
}

function childrenOf(node: XmlNode): XmlNode[] {
  const value = node[nameOf(node)];
  return Array.isArray(value) ? (value as XmlNode[]) : [];
}

function attributesOf(node: XmlNode): Attributes {
  return (node[":@"] as Attributes | undefined) ?? {};
}

function child(node: XmlNode | undefined, name: string): XmlNode | undefined {
  return node && childrenOf(node).find((item) => nameOf(item) === name);
}

function find(nodes: XmlNode[], name: string): XmlNode | undefined {
  for (const node of nodes) {
    if (nameOf(node) === name) return node;
    const found = find(childrenOf(node), name);
    if (found) return found;
  }
  return undefined;
}

/** Placeholder type of a shape, picture or frame; undefined for anything else. */
function placeholderType(node: XmlNode): string | undefined {
  for (const item of childrenOf(node)) {
    if (!/^p:nv\w*Pr$/.test(nameOf(item))) continue;
    const placeholder = child(child(item, "p:nvPr"), "p:ph");
    if (placeholder) return attributesOf(placeholder).type ?? "obj";
  }
  return undefined;
}

function isSkippedShape(node: XmlNode): boolean {
  return SKIPPED_PLACEHOLDERS.has(placeholderType(node) ?? "");
}

function isVolatileField(node: XmlNode): boolean {
  const type = attributesOf(node).type ?? "";
  return (
    nameOf(node) === "a:fld" &&
    (type === "slidenum" || type.startsWith("datetime"))
  );
}

function textOf(node: XmlNode): string {
  return childrenOf(node)
    .map((item) => String(item["#text"] ?? ""))
    .join("");
}

/** Text of one `a:p`, including line breaks and equations. */
function paragraphText(node: XmlNode): string {
  const name = nameOf(node);
  if (TEXT_ELEMENTS.has(name)) return textOf(node);
  if (name === "a:br") return "\n";
  if (name === "a:tab") return "\t";
  if (isVolatileField(node)) return "";
  // Tab stop definitions are not tab characters
  if (name === "a:pPr") return "";
  return oneBranch(node).map(paragraphText).join("");
}

/** Markup that PowerPoint may write or omit for the same drawing. */
function isOptionalMarkup(node: XmlNode): boolean {
  const name = nameOf(node);
  if (/^a:\w+Locks$/.test(name) || name.endsWith(":extLst")) return true;
  if (OPTIONAL_LISTS.has(name)) {
    return childrenOf(node).every((item) => nameOf(item) === "#text");
  }
  const text = name === "a:r" ? child(node, "a:t") : undefined;
  return text !== undefined && textOf(text) === "";
}

function isIgnoredAttribute(
  element: string,
  key: string,
  value: string,
): boolean {
  return (
    VOLATILE_ATTRIBUTES.has(key) ||
    key.startsWith("xmlns") ||
    (key === "id" && RENUMBERED_ID_ELEMENTS.has(element)) ||
    (element === "a:srcRect" && value === "0")
  );
}

/** Children to read: `mc:AlternateContent` holds the same content twice. */
function oneBranch(node: XmlNode): XmlNode[] {
  if (nameOf(node) !== "mc:AlternateContent") return childrenOf(node);
  const branch = child(node, "mc:Choice") ?? child(node, "mc:Fallback");
  return branch ? [branch] : [];
}

class Package {
  readonly #files: Record<string, Uint8Array>;
  readonly #hashes = new Map<string, string>();

  constructor(bytes: Uint8Array) {
    this.#files = unzipSync(bytes);
  }

  has(path: string): boolean {
    return path in this.#files;
  }

  #bytes(path: string): Uint8Array {
    const bytes = this.#files[path];
    if (!bytes) throw new Error(`missing part ${path}`);
    return bytes;
  }

  xml(path: string): XmlNode[] {
    return parser.parse(strFromU8(this.#bytes(path))) as XmlNode[];
  }

  relationships(path: string): Map<string, Relationship> {
    const folder = posix.dirname(path);
    const relsPath = posix.join(
      folder,
      "_rels",
      `${posix.basename(path)}.rels`,
    );
    const result = new Map<string, Relationship>();
    if (!this.#files[relsPath]) return result;
    const root = find(this.xml(relsPath), "Relationships");
    for (const node of root ? childrenOf(root) : []) {
      const { Id, Type, Target, TargetMode } = attributesOf(node);
      if (!Id || !Type || !Target) continue;
      const external = TargetMode === "External";
      const target =
        external || Target.startsWith("/")
          ? Target.replace(/^\//, "")
          : posix.join(folder === "." ? "" : folder, Target);
      result.set(Id, { type: Type, target, external });
    }
    return result;
  }

  /** Hash of a part's content, independent of part names and `rId`s. */
  partHash(path: string, visiting: Set<string>): string {
    const known = this.#hashes.get(path);
    if (known) return known;
    // Parts that point at each other: the cycle itself adds no content
    if (visiting.has(path)) return "cycle";
    visiting.add(path);
    const content = path.endsWith(".xml")
      ? JSON.stringify(this.canonical(this.xml(path), path, visiting))
      : this.#bytes(path);
    visiting.delete(path);
    const hash = sha256(content);
    this.#hashes.set(path, hash);
    return hash;
  }

  /** Serialisable form of XML nodes with only what describes their content. */
  canonical(
    nodes: XmlNode[],
    path: string,
    visiting: Set<string> = new Set([path]),
  ): unknown[] {
    const relationships = this.relationships(path);
    const visit = (items: XmlNode[], inText: boolean): unknown[] =>
      items.flatMap((node): unknown[] => {
        const name = nameOf(node);
        if (name === "#text") {
          const value = String(node["#text"]);
          return inText || value.trim() ? [value] : [];
        }
        if (
          name.startsWith("?") ||
          isSkippedShape(node) ||
          isOptionalMarkup(node)
        ) {
          return [];
        }
        const attributes = Object.entries(attributesOf(node))
          .filter(([key, value]) => !isIgnoredAttribute(name, key, value))
          .flatMap(([key, value]) => {
            if (!key.startsWith("r:")) return [[key, value]];
            const relationship = relationships.get(value);
            // A link to another slide depends on that slide, not on this one
            if (
              !relationship ||
              relationship.external ||
              !this.has(relationship.target) ||
              relationship.type.endsWith("/slide")
            ) {
              return [];
            }
            return [[key, this.partHash(relationship.target, visiting)]];
          })
          .sort(([a = ""], [b = ""]) => (a < b ? -1 : a > b ? 1 : 0));
        const children = childrenOf(node).filter(
          (item) => !(isVolatileField(node) && nameOf(item) === "a:t"),
        );
        return [[name, attributes, visit(children, TEXT_ELEMENTS.has(name))]];
      });
    return visit(nodes, false);
  }
}

function sha256(content: string | Uint8Array): string {
  return createHash("sha256").update(content).digest("hex");
}

/** Non-empty paragraphs of a tree, SmartArt included, in document order. */
function paragraphs(
  pack: Package,
  relationships: Map<string, Relationship>,
  nodes: XmlNode[],
): string[] {
  return nodes.flatMap((node): string[] => {
    const name = nameOf(node);
    if (isSkippedShape(node)) return [];
    if (name === "a:p") {
      const text = paragraphText(node).trimEnd();
      return text.trim() ? [text] : [];
    }
    if (name === "dgm:relIds") {
      const data = relationships.get(attributesOf(node)["r:dm"] ?? "");
      return data && pack.has(data.target)
        ? paragraphs(pack, relationships, pack.xml(data.target))
        : [];
    }
    return paragraphs(pack, relationships, oneBranch(node));
  });
}

/** First shape holding one of these placeholder types. */
function placeholder(
  nodes: XmlNode[],
  types: Set<string>,
): XmlNode | undefined {
  for (const node of nodes) {
    if (types.has(placeholderType(node) ?? "")) return node;
    const found = placeholder(oneBranch(node), types);
    if (found) return found;
  }
  return undefined;
}

function readNotes(pack: Package, path: string): string {
  const body = placeholder(pack.xml(path), new Set(["body"]));
  return body
    ? paragraphs(pack, pack.relationships(path), [body]).join("\n")
    : "";
}

function readSlide(pack: Package, path: string, position: number): Slide {
  const root = find(pack.xml(path), "p:sld");
  const content = child(root, "p:cSld");
  if (!root || !content) throw new Error(`${path} is not a slide`);

  const relationships = pack.relationships(path);
  const titleShape = placeholder([content], TITLE_PLACEHOLDERS);
  const title = titleShape
    ? paragraphs(pack, relationships, [titleShape])
        .join(" ")
        .replace(/\s+/g, " ")
        .trim()
    : "";
  const text = paragraphs(pack, relationships, [content]).join("\n");
  const notesPart = [...relationships.values()].find((item) =>
    item.type.endsWith("/notesSlide"),
  );
  const notes = notesPart ? readNotes(pack, notesPart.target) : "";
  const fingerprint = sha256(
    JSON.stringify([text, notes, pack.canonical([content], path)]),
  );
  const hidden = ["0", "false"].includes(attributesOf(root).show ?? "");

  return { position, title, text, notes, hidden, fingerprint };
}

function readSlides(bytes: Uint8Array): Slide[] {
  const pack = new Package(bytes);
  const main = [...pack.relationships("").values()].find((item) =>
    item.type.endsWith("/officeDocument"),
  );
  if (!main) throw new Error("not a presentation");

  const relationships = pack.relationships(main.target);
  const list = find(pack.xml(main.target), "p:sldIdLst");
  return (list ? childrenOf(list) : [])
    .filter((node) => nameOf(node) === "p:sldId")
    .map((node, index) => {
      const slide = relationships.get(attributesOf(node)["r:id"] ?? "");
      if (!slide) throw new Error("slide list points at a missing slide");
      return readSlide(pack, slide.target, index + 1);
    });
}

const escapeAttribute = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");

const localName = (node: XmlNode) => nameOf(node).split(":").at(-1);

/**
 * A relationships part with no external target. Always written again from what
 * was parsed: markup the parser and PowerPoint read differently cannot survive.
 */
function neutralizedRelationships(path: string, content: Uint8Array) {
  const root = (parser.parse(strFromU8(content)) as XmlNode[]).find(
    (node) => localName(node) === "Relationships",
  );
  // What cannot be inspected is not handed to PowerPoint
  if (!root) throw new Error(`unreadable relationships ${path}`);

  const items = childrenOf(root)
    .filter((node) => localName(node) === "Relationship")
    .map((node) => {
      const attributes = { ...attributesOf(node) };
      // Hyperlinks too: they draw nothing, and their declared type is not proof
      if (attributes.TargetMode?.toLowerCase() === "external") {
        attributes.Target = "removed";
      }
      const written = Object.entries(attributes)
        .map(([key, value]) => ` ${key}="${escapeAttribute(value)}"`)
        .join("");
      return `<Relationship${written}/>`;
    });
  return strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items.join("")}</Relationships>`,
  );
}

/**
 * A copy of a `.pptx` that PowerPoint can open without fetching anything: a
 * linked picture or object of an untrusted file could reach a remote server.
 * Always packed again, so that PowerPoint reads the very parts inspected here.
 */
export function withoutExternalLinks(bytes: Uint8Array): Uint8Array {
  const files = Object.fromEntries(
    Object.entries(unzipSync(bytes)).map(([path, content]) => [
      path,
      path.toLowerCase().endsWith(".rels")
        ? neutralizedRelationships(path, content)
        : content,
    ]),
  );
  return zipSync(files, { level: 0 });
}

/** Reads the slides of a `.pptx`, in the order of the presentation. */
export function readPresentation(bytes: Uint8Array): ReadResult {
  try {
    return { ok: true, value: readSlides(bytes) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: { code: "unreadable-pptx", message } };
  }
}
