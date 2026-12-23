import { createHash } from "node:crypto";
import { NOTES_FORMAT_VERSION } from "../../format/notes.ts";
import type { StudentNotes } from "./notes.ts";

export type NotesFingerprintInput = {
  /** Fingerprints of the slides of the chapter, in order. */
  slides: string[];
  studentNotes: StudentNotes[];
  language: string;
  prompts: { notes: string; review: string; repair: string };
};

/** What the notes of a chapter were written from (AD-11). */
export function notesFingerprint({
  slides,
  studentNotes,
  language,
  prompts,
}: NotesFingerprintInput): string {
  // Git may convert the line endings of the prompts
  const lines = (text: string) => text.replace(/\r\n/g, "\n");
  const inputs = [
    slides,
    studentNotes.map(({ file, text }) => [file, text]),
    language,
    [prompts.notes, prompts.review, prompts.repair].map(lines),
    NOTES_FORMAT_VERSION,
  ];
  return createHash("sha256").update(JSON.stringify(inputs)).digest("hex");
}
