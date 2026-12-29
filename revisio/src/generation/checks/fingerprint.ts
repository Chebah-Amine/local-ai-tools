import { createHash } from "node:crypto";
import { CARDS_FORMAT_VERSION } from "../../format/cards.ts";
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

export type DerivedFingerprintInput = {
  /** Fingerprints of the slides of the chapter, in order. */
  slides: string[];
  studentNotes: StudentNotes[];
  language: string;
  prompts: { write: string; review: string; repair: string };
  /** `notesHash` of the notes of the chapter. */
  notes: string;
};

/** A support written from the sheet, in the format of the given version. */
function derivedFingerprint(
  { slides, studentNotes, language, prompts, notes }: DerivedFingerprintInput,
  version: number,
): string {
  return hashOf([
    slides,
    studentNotes.map(({ file, text }) => [file, text]),
    language,
    [prompts.write, prompts.review, prompts.repair].map(lines),
    version,
    notes,
  ]);
}

/** What the quiz of a chapter was written from (AD-11). */
export function quizFingerprint(input: DerivedFingerprintInput): string {
  return derivedFingerprint(input, QUIZ_FORMAT_VERSION);
}

/** What the cards of a chapter were written from (AD-11). */
export function cardsFingerprint(input: DerivedFingerprintInput): string {
  return derivedFingerprint(input, CARDS_FORMAT_VERSION);
}
