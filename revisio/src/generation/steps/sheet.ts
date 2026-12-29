import { join } from "node:path";
import { type Notes, notesSchema } from "../../format/notes.ts";
import { supportStatusSchema } from "../../format/status.ts";
import { readJson } from "./files.ts";

/** The notes of a chapter, when their last attempt made them `ready`. */
export async function readyNotes(folder: string): Promise<Notes | undefined> {
  const status = await readJson(
    join(folder, "notes.status.json"),
    supportStatusSchema,
  );
  if (!status.ok || status.value?.state !== "ready") return undefined;
  const notes = await readJson(join(folder, "notes.json"), notesSchema);
  return notes.ok ? notes.value : undefined;
}

/** Whether the notes hold an element a derived support may cite (INV-1). */
export function isCitable({ sections }: Notes): boolean {
  return sections.some((section) =>
    section.elements.some((element) => element.nature !== "complement"),
  );
}
