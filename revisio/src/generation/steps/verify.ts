import type { ClaudeCall } from "../../format/status.ts";
import type { ClaudeClient, ClaudeRequest } from "../ports.ts";

export type CallContext = {
  claude: ClaudeClient;
  /** Records each call as soon as it is made. */
  onCall: (call: ClaudeCall) => Promise<void>;
};

export async function askAndRecord<T>(
  { claude, onCall }: CallContext,
  request: ClaudeRequest<T>,
) {
  const result = await claude.ask(request);
  await onCall(result.call);
  return result;
}

/** Applies each repair to the item it names; returns the repaired items. */
export function applyRepairs<
  Item extends { id: string },
  Repair extends { id: string },
>(
  items: Item[],
  repairs: Repair[],
  apply: (item: Item, repair: Repair) => void,
): Item[] {
  return items.flatMap((item) => {
    const given = repairs.find(({ id }) => id === item.id);
    if (!given) return [];
    apply(item, given);
    return [item];
  });
}

type Failure<E> = { ok: false; error: E };

export type Checks<Item, E> = {
  maxRepairs: number;
  /** The checks of the code on one item. */
  inspect: (
    item: Item,
  ) => Promise<{ ok: true; defects: string[] } | Failure<E>>;
  /** A new call adds to the items what it refuses on each. */
  proofread: (items: Item[]) => Promise<{ ok: true } | Failure<E>>;
  /** Claude rewrites the faulty items; returns those it gave back. */
  repair: (items: Item[]) => Promise<{ ok: true; value: Item[] } | Failure<E>>;
};

/**
 * Checks every item with the code then a review, and has the faulty ones
 * rewritten, `maxRepairs` times at most. Returns those still faulty.
 */
export async function checkAndRepair<Item extends { defects: string[] }, E>(
  items: Item[],
  { maxRepairs, inspect, proofread, repair }: Checks<Item, E>,
): Promise<{ ok: true; faulty: Item[] } | Failure<E>> {
  let pending = items;
  for (let round = 0; ; round++) {
    const conforming: Item[] = [];
    for (const item of pending) {
      const inspected = await inspect(item);
      if (!inspected.ok) return inspected;
      item.defects = inspected.defects;
      if (item.defects.length === 0) conforming.push(item);
    }
    if (conforming.length > 0) {
      const reviewed = await proofread(conforming);
      if (!reviewed.ok) return reviewed;
    }

    const faulty = items.filter((item) => item.defects.length > 0);
    if (faulty.length === 0 || round === maxRepairs) {
      return { ok: true, faulty };
    }
    const repaired = await repair(faulty);
    if (!repaired.ok) return repaired;
    pending = repaired.value;
  }
}
