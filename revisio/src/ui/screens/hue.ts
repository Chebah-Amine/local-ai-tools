import type { CSSProperties } from "react";

/** Class giving a chapter its colour, from its rank in the displayed list. */
export const hue = (rank: number) => `h${(rank % 6) + 1}`;

/** A tile and the rail of its chapter share it, to turn into one another. */
export function morphName(rank: number): CSSProperties {
  return { "--morph": `ch-${rank}` } as CSSProperties;
}
