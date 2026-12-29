import type { Notes } from "../../format/notes.ts";
import type { ClaudeCall } from "../../format/status.ts";
import type { Config } from "../config.ts";
import type { ClaudeClient, ClaudeError, ClaudeRequest } from "../ports.ts";
import type { Derived } from "./derived.ts";
import { applyRepairs, askAndRecord, checkAndRepair } from "./verify.ts";

export type DerivedCheckContext = {
  claude: ClaudeClient;
  config: Config;
  /** An empty folder: Claude reads nothing. */
  cwd: string;
  /** What the code checks the citations against. */
  sheet: Notes;
  /** What Claude reads, without the items. */
  material: object;
  prompts: { review: string; repair: string };
  limits: { maxTurns: number; timeoutMs: number };
  /** Records each call as soon as it is made. */
  onCall: (call: ClaudeCall) => Promise<void>;
  log: (message: string) => void;
};

type Failed = { ok: false; error: ClaudeError };

export type Checked<Content> =
  | {
      ok: true;
      accepted: (Content & { id: string })[];
      /** Why each removed item was; empty when all are accepted. */
      defects: string[];
      removals: number;
    }
  | Failed;

type Item<Content> = {
  id: string;
  content: Content;
  /** Why it is refused, each prefixed with its identifier. */
  defects: string[];
};

async function ask<Content extends object, T>(
  { support, item }: Derived<Content>,
  context: DerivedCheckContext,
  request: Pick<
    ClaudeRequest<T>,
    "step" | "systemPrompt" | "schema" | "settings"
  >,
  items: object[],
) {
  return askAndRecord(context, {
    ...request,
    support,
    cwd: context.cwd,
    input: JSON.stringify({ ...context.material, [`${item}s`]: items }),
  });
}

/** A new call checks the items against the notes. */
async function proofread<Content extends object>(
  derived: Derived<Content>,
  items: Item<Content>[],
  context: DerivedCheckContext,
): Promise<{ ok: true } | Failed> {
  const { support, review, messages } = derived;
  context.log(messages.reviewing(items.length));
  const result = await ask(
    derived,
    context,
    {
      step: `${support}-review`,
      systemPrompt: context.prompts.review,
      schema: review.schema,
      settings: {
        ...context.config.steps[`${support}Review`],
        ...context.limits,
      },
    },
    items.map(({ id, content }) => ({ id, ...content })),
  );
  if (!result.ok) return result;

  for (const { id: named, reason } of review.read(result.value)) {
    const item = items.find(({ id }) => id === named);
    // The review cannot be trusted
    if (!item) {
      return {
        ok: false,
        error: {
          code: "invalid-output",
          message: messages.unknownItem(named),
        },
      };
    }
    item.defects.push(`${item.id} : ${reason}`);
  }
  return { ok: true };
}

/** Claude rewrites the faulty items; returns those it gave back. */
async function repair<Content extends object>(
  derived: Derived<Content>,
  items: Item<Content>[],
  context: DerivedCheckContext,
): Promise<{ ok: true; value: Item<Content>[] } | Failed> {
  const { support, repair: answer, messages } = derived;
  context.log(messages.repairing(items.length));
  const result = await ask(
    derived,
    context,
    {
      step: `${support}-repair`,
      systemPrompt: context.prompts.repair,
      schema: answer.schema,
      settings: { ...context.config.steps[support], ...context.limits },
    },
    items.map(({ id, content, defects }) => ({
      id,
      [derived.item]: content,
      defects,
    })),
  );
  if (!result.ok) return result;

  const repaired = applyRepairs(
    items,
    answer.read(result.value),
    (item, given) => {
      item.content = given.content;
    },
  );
  return { ok: true, value: repaired };
}

/**
 * Checks every item with the code then a review, and has the faulty ones
 * rewritten, `maxRepairs` times at most. Those still faulty are removed.
 */
export async function checkDerived<Content extends object>(
  derived: Derived<Content>,
  contents: Content[],
  context: DerivedCheckContext,
): Promise<Checked<Content>> {
  const items = contents.map(
    (content, index): Item<Content> => ({
      id: `${derived.idPrefix}${index + 1}`,
      content,
      defects: [],
    }),
  );
  /** Those the code has accepted; a review may still refuse them. */
  const passed = new Set<Item<Content>>();

  const checked = await checkAndRepair<Item<Content>, ClaudeError>(items, {
    maxRepairs: context.config.maxRepairs,
    inspect: async (item) => {
      passed.delete(item);
      const sound = [...passed]
        .filter((other) => other.defects.length === 0)
        .map((other) => other.content);
      const defects = derived.defects(
        item.id,
        item.content,
        context.sheet,
        sound,
      );
      if (defects.length === 0) passed.add(item);
      return { ok: true, defects };
    },
    proofread: (conforming) => proofread(derived, conforming, context),
    repair: (faulty) => repair(derived, faulty, context),
  });
  if (!checked.ok) return checked;

  return {
    ok: true,
    accepted: items
      .filter((item) => item.defects.length === 0)
      .map(({ id, content }) => ({ id, ...content })),
    defects: checked.faulty.flatMap((item) => item.defects),
    removals: checked.faulty.length,
  };
}
