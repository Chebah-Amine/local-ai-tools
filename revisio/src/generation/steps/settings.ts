import { join } from "node:path";
import { z } from "zod";
import type { GivenRange } from "../checks/ranges.ts";
import { type Failure, invalidFile, readJson } from "./files.ts";

const name = z.string().trim().min(1);
const settingsSchema = z.strictObject({
  title: name.optional(),
  language: name.optional(),
  documents: z
    .array(
      z.strictObject({
        file: z.string(),
        chapters: z
          .array(
            z.strictObject({
              title: name,
              firstSlide: z.int(),
              lastSlide: z.int(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
});

export type Settings = {
  title: string;
  language: string;
  /** Ranges of each file named, not yet checked against its slides. */
  ranges: Map<string, GivenRange[]>;
};

export const invalidSettings = (reason: string): Failure =>
  invalidFile(`revisio.json invalide : ${reason}`);

/** `revisio.json`, the optional settings the student writes. */
export async function readSettings(
  courseDir: string,
  folderName: string,
): Promise<{ ok: true; value: Settings } | Failure> {
  const read = await readJson(join(courseDir, "revisio.json"), settingsSchema);
  if (!read.ok) return invalidSettings(read.error.message);

  const { title, language, documents = [] } = read.value ?? {};
  const ranges = new Map<string, GivenRange[]>();
  for (const { file, chapters = [] } of documents) {
    if (ranges.has(file)) {
      return invalidSettings(`« ${file} » est donné deux fois.`);
    }
    ranges.set(file, chapters);
  }
  return {
    ok: true,
    value: {
      title: title ?? folderName,
      language: language ?? "fr",
      ranges,
    },
  };
}
