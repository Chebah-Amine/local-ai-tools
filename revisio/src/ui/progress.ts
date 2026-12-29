import type { z } from "zod";
import type { Support } from "../format/supports.ts";

/** SHA-256 of the data of a support: it tells the state of another one apart. */
export async function dataHash(data: unknown): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(data)),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export const progressKey = (
  slug: string,
  chapterId: string,
  support: Support,
) => `revisio:${slug}:${chapterId}:${support}`;

/*
 * The storage may be refused, and hold anything: every screen works without it.
 */

/** What is stored there, `undefined` when there is nothing to trust. */
export function readStored<T>(
  key: string,
  schema: z.ZodType<T>,
): T | undefined {
  try {
    return schema.parse(JSON.parse(localStorage.getItem(key) ?? "null"));
  } catch {
    return undefined;
  }
}

export function writeStored(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // What would be stored lasts as long as the screen
  }
}

export function removeStored(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing could be stored either
  }
}
