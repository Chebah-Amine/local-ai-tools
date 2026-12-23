import { z } from "zod";

const text = z.string().min(1);

/** One block of content, shared by every support. */
export const blockSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("paragraph"), text }),
  z.strictObject({ kind: z.literal("list"), items: z.array(text).min(1) }),
  z
    .strictObject({
      kind: z.literal("table"),
      headers: z.array(text).min(1),
      rows: z.array(z.array(z.string())).min(1),
    })
    .refine(
      ({ headers, rows }) => rows.every((row) => row.length === headers.length),
      "every row has as many cells as there are headers",
    ),
  z.strictObject({ kind: z.literal("formula"), latex: text }),
  z.strictObject({ kind: z.literal("definition"), term: text, text }),
  z.strictObject({ kind: z.literal("pitfall"), text }),
]);

/** Where an element comes from, as written in `content/`. */
export const sourceSchema = z.strictObject({
  /** A course file, or `notes/<file>` for the student's notes. */
  document: text,
  location: z.enum(["slide", "slide-notes", "student-notes"]),
  /** Stable slide identifier, for `slide` and `slide-notes`. */
  slide: text.optional(),
  quote: text.optional(),
  /** The proof is a drawing of the slide. */
  visual: z.literal(true).optional(),
});

/**
 * A sourced element: course content, a complement that cites nothing, or a
 * correction that keeps the course statement beside the corrected block.
 */
export function elementSchema<
  Source extends z.ZodType,
  Extra extends z.ZodRawShape,
>(source: Source, extra: Extra) {
  const sources = z.array(source).min(1);
  return z.discriminatedUnion("nature", [
    z.strictObject({
      ...extra,
      nature: z.literal("course"),
      block: blockSchema,
      sources,
    }),
    z.strictObject({
      ...extra,
      nature: z.literal("complement"),
      block: blockSchema,
    }),
    z.strictObject({
      ...extra,
      nature: z.literal("correction"),
      statement: text,
      sources,
      reason: text,
      block: blockSchema,
    }),
  ]);
}

export type Block = z.infer<typeof blockSchema>;
export type Source = z.infer<typeof sourceSchema>;
