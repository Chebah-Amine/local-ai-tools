import { z } from "zod";

const text = z.string().min(1);

const table = z.strictObject({
  kind: z.literal("table"),
  headers: z.array(text).min(1),
  rows: z.array(z.array(z.string())).min(1),
});

export const isRectangular = ({
  headers,
  rows,
}: {
  headers: string[];
  rows: string[][];
}) => rows.every((row) => row.length === headers.length);

const blocksWith = <Table extends typeof table>(tableSchema: Table) =>
  z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("paragraph"), text }),
    z.strictObject({ kind: z.literal("list"), items: z.array(text).min(1) }),
    tableSchema,
    z.strictObject({ kind: z.literal("formula"), latex: text }),
    z.strictObject({ kind: z.literal("definition"), term: text, text }),
    z.strictObject({ kind: z.literal("pitfall"), text }),
  ]);

/** One block of content, shared by every support. */
export const blockSchema = blocksWith(
  table.refine(
    isRectangular,
    "every row has as many cells as there are headers",
  ),
);

/**
 * A block as Claude answers it: a ragged table is a defect of its element, not
 * a reason to refuse the whole answer.
 */
export const answerBlockSchema = blocksWith(table);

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
>(source: Source, extra: Extra, block: typeof answerBlockSchema = blockSchema) {
  const sources = z.array(source).min(1);
  return z.discriminatedUnion("nature", [
    z.strictObject({
      ...extra,
      nature: z.literal("course"),
      block,
      sources,
    }),
    z.strictObject({
      ...extra,
      nature: z.literal("complement"),
      block,
    }),
    z.strictObject({
      ...extra,
      nature: z.literal("correction"),
      statement: text,
      sources,
      reason: text,
      block,
    }),
  ]);
}

export type Block = z.infer<typeof blockSchema>;
export type Source = z.infer<typeof sourceSchema>;
