import {
  type Notes,
  type NotesAnswer,
  repairAnswerSchema,
  reviewAnswerSchema,
} from "../../format/notes.ts";
import type { ClaudeCall } from "../../format/status.ts";
import {
  type AnswerElement,
  assembleNotes,
  type ChapterSources,
  checkElement,
  type NotesElement,
} from "../checks/notes.ts";
import type { Config } from "../config.ts";
import type { ClaudeClient, ClaudeError, ClaudeRequest } from "../ports.ts";

export type ReviewContext = {
  claude: ClaudeClient;
  config: Config;
  /** The folder of the chapter images. */
  cwd: string;
  /** What the code checks the elements against. */
  sources: ChapterSources;
  /** What Claude reads: the slides and the student's notes. */
  material: object;
  prompts: { review: string; repair: string };
  limits: { maxTurns: number; timeoutMs: number };
  /** Records each call as soon as it is made. */
  onCall: (call: ClaudeCall) => Promise<void>;
  log: (message: string) => void;
};

export type Review =
  | {
      ok: true;
      /** Nothing when every element was removed. */
      notes: Notes | undefined;
      removals: number;
      /** Why each removed element was refused. */
      defects: string[];
    }
  | { ok: false; error: ClaudeError };

type Item = {
  id: string;
  section: string;
  element: AnswerElement;
  /** What the element becomes once published, when it passes the code. */
  written?: NotesElement;
  defects: string[];
};

async function ask<T>(
  context: ReviewContext,
  request: Pick<
    ClaudeRequest<T>,
    "step" | "systemPrompt" | "schema" | "settings"
  >,
  content: object,
) {
  const result = await context.claude.ask({
    ...request,
    support: "notes",
    cwd: context.cwd,
    input: JSON.stringify({ ...context.material, ...content }),
  });
  await context.onCall(result.call);
  return result;
}

/** A new call proofreads elements and records what it finds on each. */
async function proofread(
  items: Item[],
  context: ReviewContext,
): Promise<{ ok: true } | { ok: false; error: ClaudeError }> {
  context.log(`Fiche : Claude relit ${items.length} élément(s)…`);
  const titles = [...new Set(items.map((item) => item.section))];
  const result = await ask(
    context,
    {
      step: "review",
      systemPrompt: context.prompts.review,
      schema: reviewAnswerSchema,
      settings: { ...context.config.steps.review, ...context.limits },
    },
    {
      sections: titles.map((title) => ({
        title,
        elements: items
          .filter((item) => item.section === title)
          .map(({ id, element }) => ({ id, ...element })),
      })),
    },
  );
  if (!result.ok) return result;

  for (const { element, kind, reason } of result.value.defects) {
    const item = items.find(({ id }) => id === element);
    // A review that names another element cannot be trusted
    if (!item) {
      return {
        ok: false,
        error: {
          code: "invalid-output",
          message: `La relecture signale un élément non relu : « ${element} ».`,
        },
      };
    }
    item.defects.push(`${kind} : ${reason}`);
  }
  return { ok: true };
}

/** Claude rewrites the faulty elements; returns those it gave back. */
async function repair(
  items: Item[],
  context: ReviewContext,
): Promise<{ ok: true; value: Item[] } | { ok: false; error: ClaudeError }> {
  context.log(`Fiche : Claude répare ${items.length} élément(s)…`);
  const result = await ask(
    context,
    {
      step: "repair",
      systemPrompt: context.prompts.repair,
      schema: repairAnswerSchema,
      settings: { ...context.config.steps.notes, ...context.limits },
    },
    {
      elements: items.map(({ id, section, element, defects }) => ({
        id,
        section,
        element,
        defects,
      })),
    },
  );
  if (!result.ok) return result;

  const repaired = items.flatMap((item) => {
    const given = result.value.repairs.find(({ id }) => id === item.id);
    if (!given) return [];
    item.element = given.element;
    return [item];
  });
  return { ok: true, value: repaired };
}

/**
 * Checks every element of an answer with the code then a review, has the faulty
 * ones repaired, and removes those still faulty after the last repair.
 */
export async function reviewNotes(
  answer: NotesAnswer,
  context: ReviewContext,
): Promise<Review> {
  let count = 0;
  const sections = answer.sections.map(({ title, elements }) => ({
    title,
    items: elements.map((element): Item => {
      const id = `e${++count}`;
      return { id, section: title, element, defects: [] };
    }),
  }));
  const items = sections.flatMap((section) => section.items);

  let pending = items;
  let faulty: Item[];
  for (let round = 0; ; round++) {
    const conforming: Item[] = [];
    for (const item of pending) {
      const checked = checkElement(item.id, item.element, context.sources);
      if (checked.ok) {
        item.written = checked.value;
        item.defects = [];
        conforming.push(item);
      } else {
        item.defects = checked.defects;
      }
    }
    if (conforming.length > 0) {
      const reviewed = await proofread(conforming, context);
      if (!reviewed.ok) return reviewed;
    }

    faulty = items.filter((item) => item.defects.length > 0);
    if (faulty.length === 0 || round === context.config.maxRepairs) break;
    const repaired = await repair(faulty, context);
    if (!repaired.ok) return repaired;
    pending = repaired.value;
  }

  return {
    ok: true,
    notes: assembleNotes(
      sections.map((section) => ({
        title: section.title,
        elements: section.items.flatMap((item) =>
          item.defects.length === 0 ? (item.written ?? []) : [],
        ),
      })),
    ),
    removals: faulty.length,
    defects: faulty.map(({ id, defects }) => `${id} : ${defects.join(" ")}`),
  };
}
