import type { Notes } from "../../format/notes.ts";
import { normalize } from "./notes.ts";

/** A text as displayed: the bold and code marks do not tell two apart. */
export function shownText(value: string): string {
  return normalize(value.replace(/\*\*|`/g, ""));
}

export function textDefect(
  value: string,
  limit: number,
  name: string,
): string | undefined {
  if (shownText(value) === "") return `${name} : texte vide`;
  if (value.length > limit) return `${name} : plus de ${limit} caractères`;
  return undefined;
}

/** What is wrong with the elements of the sheet an item cites (INV-1). */
export function citationDefects(elements: string[], sheet: Notes): string[] {
  if (elements.length === 0) return ["aucun élément de la fiche cité"];
  const natures = new Map(
    sheet.sections.flatMap((section) =>
      section.elements.map(({ id, nature }) => [id, nature] as const),
    ),
  );
  return elements.flatMap((element) => {
    const nature = natures.get(element);
    if (nature === undefined) return [`élément inconnu : « ${element} »`];
    if (nature === "complement") {
      return [`élément « ${element} » cité : c'est un Complément`];
    }
    return [];
  });
}
