import { z } from "zod";
import { DESIGN } from "./design.ts";
import type { Notes } from "./notes.ts";

export const DIAGRAMS_FORMAT_VERSION = 1;

/** Width of the `viewBox` of every diagram. */
export const DIAGRAM_WIDTH = 760;

/** The only classes a diagram may use; `wrapDiagram` gives them their style. */
export const DIAGRAM_CLASSES = [
  "box",
  "accent",
  "soft",
  "line",
  "dashed",
  "head",
  "label",
  "strong",
  "on-accent",
] as const;

const text = z.string().min(1);

const diagram = z.strictObject({
  title: text,
  /** What the diagram must make clear. */
  idea: text,
  /** Text shown when the image cannot be seen. */
  alt: text,
  /** Identifiers of the elements of the notes it comes from. */
  elements: z.array(text).min(1),
  svg: text,
});

/** What Claude answers for the diagrams of one chapter. */
export const diagramsAnswerSchema = (maxDiagrams: number) =>
  z.strictObject({ diagrams: z.array(diagram).min(1).max(maxDiagrams) });

const verdict = z.strictObject({
  id: text,
  /** The diagram shows its idea. */
  idea: z.boolean(),
  /** Its links, signs and values are those of the course. */
  exact: z.boolean(),
  readable: z.boolean(),
  /** It is more than a network of linked words. */
  beyondWords: z.boolean(),
  /** Why, when a criterion is not met. */
  reason: text.optional(),
});

/** What Claude answers when it judges rendered diagrams: one verdict each. */
export const diagramsReviewAnswerSchema = z.strictObject({
  verdicts: z.array(verdict),
});

/** What Claude answers when it rewrites the refused diagrams. */
export const diagramsRepairAnswerSchema = z.strictObject({
  repairs: z.array(z.strictObject({ id: text, diagram })),
});

export type DiagramVerdict = z.infer<typeof verdict>;

/** `content/<course-slug>/<chapter-id>/diagrams.json`. */
export const diagramsSchema = z.strictObject({
  formatVersion: z.literal(DIAGRAMS_FORMAT_VERSION),
  /** `notesHash` of the notes the diagrams come from. */
  notes: text,
  diagrams: z.array(diagram.extend({ id: text })).min(1),
});

export type Diagram = z.infer<typeof diagram>;
export type Diagrams = z.infer<typeof diagramsSchema>;

/**
 * SHA-256 of what the notes say. The document of a source is left out: renaming
 * a course file does not change the notes.
 */
export async function notesHash({ sections }: Notes): Promise<string> {
  const content = JSON.stringify(sections, (key, value: unknown) =>
    key === "document" ? undefined : value,
  );
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(content),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export type DiagramHue = 1 | 2 | 3 | 4 | 5 | 6;
export type DiagramTheme = "light" | "dark";

function styleSheet(hue: DiagramHue, theme: DiagramTheme): string {
  const color = (name: keyof typeof DESIGN.colors) =>
    DESIGN.colors[
      theme === "dark" ? (`${name}-dark` as keyof typeof DESIGN.colors) : name
    ];
  const { diagram: font, meta, label } = DESIGN.typography;
  const ink = color("ink");
  // A shape class never paints a text in a ground colour
  const shape = (name: string) => `.${name}:not(text,tspan)`;
  return [
    `svg{font-family:${font.fontFamily};font-size:${font.fontSize}}`,
    `rect,circle,ellipse,line,polyline,polygon,path{fill:none;stroke:${ink};stroke-width:2}`,
    `text{fill:${ink};stroke:none}`,
    `.bg:not(text,tspan){fill:${color("bg")};stroke:none}`,
    `${shape("box")}{fill:${color("soft")}}`,
    `${shape("accent")}{fill:${color(`chapter-${hue}`)}}`,
    `${shape("soft")}{fill:${color(`chapter-${hue}-tint`)};stroke:none}`,
    `${shape("line")}{fill:none}`,
    `${shape("dashed")}{stroke:${color("outline")};stroke-dasharray:6 5}`,
    `${shape("head")}{fill:${ink};stroke:none}`,
    `.label{font-size:${meta.fontSize}}`,
    `:is(text,tspan).label{fill:${color("mute")}}`,
    `.strong{font-weight:${label.fontWeight}}`,
    `:is(text,tspan).on-accent{fill:${color("field-ink")}}`,
  ].join("");
}

/**
 * A standalone SVG, styled for one chapter hue and one theme, from a diagram
 * the code has accepted: an `<img>` receives no style from the page.
 */
export function wrapDiagram(
  svg: string,
  hue: DiagramHue,
  theme: DiagramTheme,
): string {
  const source = svg.trim();
  const start = source.indexOf(">") + 1;
  const viewBox = /viewBox\s*=\s*(["'])(.*?)\1/.exec(source.slice(0, start));
  const height = viewBox?.[2]?.trim().split(/\s+/)[3];
  if (!height) throw new Error("diagram without viewBox");
  const size = `width="${DIAGRAM_WIDTH}" height="${height}"`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${DIAGRAM_WIDTH} ${height}" ${size}>`,
    `<style>${styleSheet(hue, theme)}</style>`,
    `<rect class="bg" ${size}/>`,
    source.slice(start),
  ].join("");
}
