/** The kinds of revision material, one file each per chapter. */
export const SUPPORTS = ["notes", "diagrams", "quiz", "cards"] as const;

export type Support = (typeof SUPPORTS)[number];
