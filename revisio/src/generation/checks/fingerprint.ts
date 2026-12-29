import { createHash } from "node:crypto";
import { DIAGRAMS_FORMAT_VERSION } from "../../format/diagrams.ts";
import { NOTES_FORMAT_VERSION } from "../../format/notes.ts";
import { QUIZ_FORMAT_VERSION } from "../../format/quiz.ts";
import type { StudentNotes } from "./notes.ts";

export type NotesFingerprintInput = {
  /** Fingerprints of the slides of the chapter, in order. */
  slides: string[];
  studentNotes: StudentNotes[];
  language: string;
  prompts: { notes: string; review: string; repair: string };
};

// Git may convert the line endings of the prompts
const lines = (text: string) => text.replace(/\r\n/g, "\n");

const hashOf = (inputs: unknown[]) =>
  createHash("sha256").update(JSON.stringify(inputs)).digest("hex");

/** What the notes of a chapter were written from (AD-11). */
export function notesFingerprint({
  slides,
  studentNotes,
  language,
  prompts,
}: NotesFingerprintInput): string {
  const inputs = [
    slides,
    studentNotes.map(({ file, text }) => [file, text]),
    language,
    [prompts.notes, prompts.review, prompts.repair].map(lines),
    NOTES_FORMAT_VERSION,
  ];
  return hashOf(inputs);
}

export type DiagramsFingerprintInput = {
  /** Fingerprints of the slides of the chapter, in order. */
  slides: string[];
  studentNotes: StudentNotes[];
  language: string;
  prompts: { draw: string; review: string; repair: string };
  /** `notesHash` of the notes of the chapter. */
  notes: string;
};

/** What the diagrams of a chapter were drawn from (AD-11). */
export function diagramsFingerprint({
  slides,
  studentNotes,
  language,
  prompts,
  notes,
}: DiagramsFingerprintInput): string {
  return hashOf([
    slides,
    studentNotes.map(({ file, text }) => [file, text]),
    language,
    [prompts.draw, prompts.review, prompts.repair].map(lines),
    DIAGRAMS_FORMAT_VERSION,
    notes,
  ]);
}

export type QuizFingerprintInput = {
  /** Fingerprints of the slides of the chapter, in order. */
  slides: string[];
  studentNotes: StudentNotes[];
  language: string;
  prompts: { write: string; review: string; repair: string };
  /** `notesHash` of the notes of the chapter. */
  notes: string;
};

/** What the quiz of a chapter was written from (AD-11). */
export function quizFingerprint({
  slides,
  studentNotes,
  language,
  prompts,
  notes,
}: QuizFingerprintInput): string {
  return hashOf([
    slides,
    studentNotes.map(({ file, text }) => [file, text]),
    language,
    [prompts.write, prompts.review, prompts.repair].map(lines),
    QUIZ_FORMAT_VERSION,
    notes,
  ]);
}
