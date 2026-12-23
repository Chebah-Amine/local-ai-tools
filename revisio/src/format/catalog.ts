import { z } from "zod";
import { idSchema } from "./course.ts";

/** `/content/index.json`: the courses the server finds in `content/`. */
export const catalogSchema = z.strictObject({ courses: z.array(idSchema) });

export type Catalog = z.infer<typeof catalogSchema>;
