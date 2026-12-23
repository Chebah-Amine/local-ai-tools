import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { setTimeout } from "node:timers/promises";
import { z } from "zod";

export type Failure = {
  ok: false;
  error: { code: "invalid-file" | "split-failed"; message: string };
};

export const invalidFile = (message: string): Failure => ({
  ok: false,
  error: { code: "invalid-file", message },
});

export const splitFailed = (message: string): Failure => ({
  ok: false,
  error: { code: "split-failed", message },
});

type Read<T> = { ok: true; value: T | undefined } | Failure;

/** Reads an optional JSON file against its schema. */
export async function readJson<T>(
  path: string,
  schema: z.ZodType<T>,
): Promise<Read<T>> {
  let content: string;
  try {
    content = await readFile(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { ok: true, value: undefined };
    }
    throw error;
  }
  let data: unknown;
  try {
    // Windows editors may start a file with a byte order mark
    data = JSON.parse(content.replace(/^\uFEFF/, ""));
  } catch (error) {
    return invalidFile(`JSON invalide : ${String(error)}`);
  }
  const result = schema.safeParse(data);
  return result.success
    ? { ok: true, value: result.data }
    : invalidFile(z.prettifyError(result.error));
}

// Windows refuses to replace a file that an antivirus or a reader holds open
const BUSY = ["EACCES", "EBUSY", "EPERM"];
const ATTEMPTS = 5;

async function replace(from: string, to: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await rename(from, to);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? "";
      if (attempt === ATTEMPTS || !BUSY.includes(code)) throw error;
      await setTimeout(100 * attempt);
    }
  }
}

export async function writeJson(path: string, data: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, `${JSON.stringify(data, null, 2)}\n`);
    await replace(temporary, path);
  } finally {
    await rm(temporary, { force: true });
  }
}
