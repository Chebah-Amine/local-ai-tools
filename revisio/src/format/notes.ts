import { z } from "zod";
import { answerBlockSchema, elementSchema, sourceSchema } from "./element.ts";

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

const answerElementSchema = elementSchema(
  citationSchema,
  {},
  answerBlockSchema,
);

/** What Claude answers for the notes of one chapter. */
export const notesAnswerSchema = z.strictObject({
  sections: sections(answerElementSchema),
});

/** What Claude answers when it proofreads elements: the faulty ones only. */
export const reviewAnswerSchema = z.strictObject({
  defects: z.array(
    z.strictObject({
      element: text,
      kind: z.enum([
        "unsupported",
        "false-source",
        "visual-unconfirmed",
        "unmarked-complement",
      ]),
      reason: text,
    }),
  ),
});

/** What Claude answers when it rewrites the faulty elements. */
export const repairAnswerSchema = z.strictObject({
  repairs: z.array(z.strictObject({ id: text, element: answerElementSchema })),
});

/** `content/<course-slug>/<chapter-id>/notes.json`. */
export const notesSchema = z.strictObject({
  formatVersion: z.literal(NOTES_FORMAT_VERSION),
  sections: sections(elementSchema(sourceSchema, { id: text })),
});

/** Whether the notes hold an element a derived support may cite (INV-1). */
export function isCitable({ sections }: Notes): boolean {
  return sections.some((section) =>
    section.elements.some((element) => element.nature !== "complement"),
  );
}

export type NotesAnswer = z.infer<typeof notesAnswerSchema>;
export type Citation = z.infer<typeof citationSchema>;
export type Notes = z.infer<typeof notesSchema>;
