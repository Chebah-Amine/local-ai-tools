import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { readPdfText } from "../adapters/pdf.ts";
import type { StudentNotes } from "../checks/notes.ts";

export type StudentNotesResult =
  | { ok: true; value: StudentNotes[] }
  | {
      ok: false;
      error: { code: "unreadable-pdf" | "not-utf8"; message: string };
    };

// Refuses other encodings instead of garbling them, and drops the BOM
const utf8 = new TextDecoder("utf-8", { fatal: true });

function decode(bytes: Uint8Array): string | undefined {
  try {
    return utf8.decode(bytes);
  } catch {
    return undefined;
  }
}

/** The `.md`, `.txt` and `.pdf` files of `cours/<folder>/notes/`. */
export async function readStudentNotes(
  courseDir: string,
  log: (message: string) => void,
): Promise<StudentNotesResult> {
  const folder = join(courseDir, "notes");
  const entries = await readdir(folder, { withFileTypes: true }).catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return [];
      throw error;
    },
  );

  const value: StudentNotes[] = [];
  const files = entries.filter((entry) => entry.isFile());
  for (const { name } of files.sort((a, b) => a.name.localeCompare(b.name))) {
    if (!/\.(md|txt|pdf)$/i.test(name)) {
      log(`Notes ignorées : « ${name} » n'est ni .md, ni .txt, ni .pdf.`);
      continue;
    }
    const bytes = await readFile(join(folder, name));
    if (!/\.pdf$/i.test(name)) {
      const text = decode(bytes);
      if (text === undefined) {
        return {
          ok: false,
          error: {
            code: "not-utf8",
            message: `Notes illisibles : « notes/${name} » n'est pas en UTF-8. Enregistrez-le en UTF-8.`,
          },
        };
      }
      value.push({ file: name, text });
      continue;
    }
    const read = await readPdfText(bytes);
    if (!read.ok) {
      return {
        ok: false,
        error: {
          code: read.error.code,
          message: `Notes illisibles : « notes/${name} » (${read.error.message}).`,
        },
      };
    }
    if (read.value.trim() === "") {
      log(`Notes ignorées : « ${name} » n'a pas de texte.`);
      continue;
    }
    value.push({ file: name, text: read.value });
  }
  return { ok: true, value };
}
