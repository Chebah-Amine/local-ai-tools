import { z } from "zod";

export const COURSE_FORMAT_VERSION = 1;

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const text = z.string().min(1);

const slide = z.strictObject({
  id,
  position: z.int().positive(),
  fingerprint: text,
});

const chapter = z.strictObject({
  id,
  title: text,
  document: text,
  slides: z.array(id).min(1),
});

/** `content/<course-slug>/course.json`: the frozen split of a course. */
export const courseSchema = z
  .strictObject({
    formatVersion: z.literal(COURSE_FORMAT_VERSION),
    slug: id,
    title: text,
    language: text,
    documents: z.array(z.strictObject({ file: text, slides: z.array(slide) })),
    chapters: z.array(chapter),
  })
  .refine(
    ({ documents, chapters }) =>
      chapters.every(({ document, slides }) => {
        const known = documents.find((item) => item.file === document)?.slides;
        return slides.every((ref) => known?.some((item) => item.id === ref));
      }),
    "a chapter refers to an unknown slide",
  );

export type Course = z.infer<typeof courseSchema>;
export type Chapter = Course["chapters"][number];
