/** Class giving a chapter its colour, from its rank in the displayed list. */
export const hue = (rank: number) => `h${(rank % 6) + 1}`;
