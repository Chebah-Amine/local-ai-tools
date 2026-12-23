import { z } from "zod";
import { elementSchema, sourceSchema } from "./element.ts";

export const NOTES_FORMAT_VERSION = 1;

const text = z.string().min(1);
const position = z.int().positive();

/** A source as Claude cites it: a slide position or a file of notes. */
const citationSchema = z.discriminatedUnion("location", [
  z.strictObject({
    location: z.enum(["slide", "slide-notes"]),
    slide: position,
    quote: z.string().optional(),
    visual: z.boolean().optional(),
  }),
  z.strictObject({
    location: z.literal("student-notes"),
    file: text,
    quote: z.string(),
  }),
]);

const sections = <Element extends z.ZodType>(element: Element) =>
  z
    .array(z.strictObject({ title: text, elements: z.array(element).min(1) }))
    .min(1);

/** What Claude answers for the notes of one chapter. */
export const notesAnswerSchema = z.strictObject({
  sections: sections(elementSchema(citationSchema, {})),
});

/** `content/<course-slug>/<chapter-id>/notes.json`. */
export const notesSchema = z.strictObject({
  formatVersion: z.literal(NOTES_FORMAT_VERSION),
  sections: sections(elementSchema(sourceSchema, { id: text })),
});

export type NotesAnswer = z.infer<typeof notesAnswerSchema>;
export type Citation = z.infer<typeof citationSchema>;
export type Notes = z.infer<typeof notesSchema>;
