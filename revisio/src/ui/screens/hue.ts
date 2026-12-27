import type { CSSProperties } from "react";
import type { DiagramHue } from "../../format/diagrams.ts";

/** The colour of a chapter, from its rank in the displayed list. */
export const hueNumber = (rank: number) => ((rank % 6) + 1) as DiagramHue;

/** Class giving a chapter its colour. */
export const hue = (rank: number) => `h${hueNumber(rank)}`;

/** A tile and the rail of its chapter share it, to turn into one another. */
export function morphName(rank: number): CSSProperties {
  return { "--morph": `ch-${rank}` } as CSSProperties;
}
