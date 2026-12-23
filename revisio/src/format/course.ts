import { z } from "zod";

export const COURSE_FORMAT_VERSION = 1;

/** Form of the course, chapter and slide identifiers, also used in paths. */
export const idSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const text = z.string().min(1);

const slide = z.strictObject({
  id: idSchema,
  position: z.int().positive(),
  fingerprint: text,
});

/** A slide that left its document, kept for the chapter that may return. */
const removedSlide = slide.extend({ chapter: idSchema });

const chapter = z
  .strictObject({
    id: idSchema,
    title: text,
    document: text,
    slides: z.array(idSchema),
    /** Slides it had when it was retired; empty while it has slides. */
    lastSlides: z.array(idSchema).default([]),
  })
  .refine(
    ({ slides, lastSlides }) => slides.length > 0 || lastSlides.length > 0,
    "only a retired chapter has no slide",
  );

const document = z.strictObject({
  file: text,
  slides: z.array(slide),
  removed: z.array(removedSlide).default([]),
});

/** A range of `revisio.json` already applied to the split. */
const appliedRange = z.strictObject({
  document: text,
  firstSlide: z.int().positive(),
  lastSlide: z.int().positive(),
  chapter: idSchema,
});

/** `content/<course-slug>/course.json`: the frozen split of a course. */
export const courseSchema = z
  .strictObject({
    formatVersion: z.literal(COURSE_FORMAT_VERSION),
    slug: idSchema,
    title: text,
    language: text,
    documents: z.array(document),
    chapters: z.array(chapter),
    ranges: z.array(appliedRange).default([]),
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
