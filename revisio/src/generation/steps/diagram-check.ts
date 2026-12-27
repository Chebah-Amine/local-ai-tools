import { join } from "node:path";
import {
  type Diagram,
  type DiagramVerdict,
  diagramsRepairAnswerSchema,
  diagramsReviewAnswerSchema,
  wrapDiagram,
} from "../../format/diagrams.ts";
import type { Notes } from "../../format/notes.ts";
import type { ClaudeCall } from "../../format/status.ts";
import { findDiagramDefects, findLayoutDefects } from "../checks/diagrams.ts";
import type { Config } from "../config.ts";
import type {
  ClaudeClient,
  ClaudeError,
  ClaudeRequest,
  DiagramRenderer,
  DiagramRenderResult,
} from "../ports.ts";

export type DiagramCheckContext = {
  claude: ClaudeClient;
  renderer: DiagramRenderer;
  config: Config;
  /** The folder of the slide images, where the renders go too. */
  cwd: string;
  /** What the code checks the citations against. */
  sheet: Notes;
  /** What Claude reads: the sheet and the cited slides. */
  material: object;
  prompts: { review: string; repair: string };
  limits: { maxTurns: number; timeoutMs: number };
  /** Records each call as soon as it is made. */
  onCall: (call: ClaudeCall) => Promise<void>;
  log: (message: string) => void;
};

type Identified = Diagram & { id: string };
type RenderError = Extract<DiagramRenderResult, { ok: false }>["error"];
type Failed = { ok: false; error: ClaudeError | RenderError };

export type CheckedDiagrams =
  | {
      ok: true;
      accepted: Identified[];
      /** Why each refused diagram was; empty when all are accepted. */
      defects: string[];
    }
  | Failed;

type Item = {
  id: string;
  diagram: Diagram;
  /** Why it is refused, each prefixed with its identifier. */
  defects: string[];
};

const CRITERIA = {
  idea: "l'idée n'est pas montrée",
  exact: "liens, signes ou valeurs inexacts",
  readable: "tout n'est pas lisible",
  beyondWords: "simple réseau de mots reliés",
} satisfies Partial<Record<keyof DiagramVerdict, string>>;

async function ask<T>(
  context: DiagramCheckContext,
  request: Pick<
    ClaudeRequest<T>,
    "step" | "systemPrompt" | "schema" | "settings"
  >,
  diagrams: object[],
) {
  const result = await context.claude.ask({
    ...request,
    support: "diagrams",
    cwd: context.cwd,
    input: JSON.stringify({ ...context.material, diagrams }),
  });
  await context.onCall(result.call);
  return result;
}

/** Checks a diagram with the code: its source first, then its render. */
async function inspect(
  { id, diagram }: Item,
  context: DiagramCheckContext,
): Promise<{ ok: true; defects: string[] } | Failed> {
  const source = findDiagramDefects([{ id, ...diagram }], context.sheet);
  if (source.length > 0) return { ok: true, defects: source };
  // Any hue and theme: they do not move a text
  const rendered = await context.renderer.render(
    wrapDiagram(diagram.svg, 1, "light"),
    join(context.cwd, `${id}.png`),
  );
  if (!rendered.ok) {
    const { code, message } = rendered.error;
    // Without Edge nothing can be checked; else only this diagram is at fault
    return code === "edge-absent"
      ? rendered
      : { ok: true, defects: [`${id} : rendu impossible : ${message}.`] };
  }
  return {
    ok: true,
    defects: findLayoutDefects(rendered.value).map(
      (defect) => `${id} : ${defect}.`,
    ),
  };
}

/** A new call looks at the renders and records what it refuses on each. */
async function proofread(
  items: Item[],
  context: DiagramCheckContext,
): Promise<{ ok: true } | Failed> {
  context.log(`Schémas : Claude relit ${items.length} schéma(s)…`);
  const result = await ask(
    context,
    {
      step: "diagrams-review",
      systemPrompt: context.prompts.review,
      schema: diagramsReviewAnswerSchema,
      settings: {
        ...context.config.steps.diagramsReview,
        ...context.limits,
        // Each image read may cost a turn
        maxTurns: context.limits.maxTurns + items.length,
      },
    },
    items.map(({ id, diagram: { svg, ...diagram } }) => ({
      id,
      ...diagram,
      image: `${id}.png`,
    })),
  );
  if (!result.ok) return result;

  const { verdicts } = result.value;
  const given = new Map(verdicts.map((verdict) => [verdict.id, verdict]));
  // One verdict per diagram, or the review cannot be trusted
  if (
    verdicts.length !== items.length ||
    given.size !== items.length ||
    !items.every(({ id }) => given.has(id))
  ) {
    return {
      ok: false,
      error: {
        code: "invalid-output",
        message:
          "La relecture des schémas ne rend pas un avis et un seul par schéma relu.",
      },
    };
  }
  for (const item of items) {
    const verdict = given.get(item.id);
    const unmet = Object.entries(CRITERIA).flatMap(([key, label]) =>
      verdict?.[key as keyof typeof CRITERIA] ? [] : [label],
    );
    if (unmet.length === 0) continue;
    const reason = verdict?.reason ? ` : ${verdict.reason}` : "";
    item.defects = [`${item.id} : ${unmet.join(", ")}${reason}.`];
  }
  return { ok: true };
}

/** Claude rewrites the refused diagrams; returns those it gave back. */
async function repair(
  items: Item[],
  context: DiagramCheckContext,
): Promise<{ ok: true; value: Item[] } | Failed> {
  context.log(`Schémas : Claude répare ${items.length} schéma(s)…`);
  const result = await ask(
    context,
    {
      step: "diagrams-repair",
      systemPrompt: context.prompts.repair,
      schema: diagramsRepairAnswerSchema,
      settings: { ...context.config.steps.diagrams, ...context.limits },
    },
    items.map(({ id, diagram, defects }) => ({ id, diagram, defects })),
  );
  if (!result.ok) return result;

  const repaired = items.flatMap((item) => {
    const given = result.value.repairs.find(({ id }) => id === item.id);
    if (!given) return [];
    item.diagram = given.diagram;
    return [item];
  });
  return { ok: true, value: repaired };
}

/**
 * Checks every diagram with the code, its render then a review, and has the
 * refused ones rewritten, `maxRepairs` times at most.
 */
export async function checkDiagrams(
  diagrams: Identified[],
  context: DiagramCheckContext,
): Promise<CheckedDiagrams> {
  const items = diagrams.map(
    ({ id, ...diagram }): Item => ({ id, diagram, defects: [] }),
  );

  let pending = items;
  for (let round = 0; ; round++) {
    const conforming: Item[] = [];
    for (const item of pending) {
      const inspected = await inspect(item, context);
      if (!inspected.ok) return inspected;
      item.defects = inspected.defects;
      if (item.defects.length === 0) conforming.push(item);
    }
    if (conforming.length > 0) {
      const reviewed = await proofread(conforming, context);
      if (!reviewed.ok) return reviewed;
    }

    const faulty = items.filter((item) => item.defects.length > 0);
    if (faulty.length === 0 || round === context.config.maxRepairs) break;
    const repaired = await repair(faulty, context);
    if (!repaired.ok) return repaired;
    pending = repaired.value;
  }

  return {
    ok: true,
    accepted: items
      .filter((item) => item.defects.length === 0)
      .map(({ id, diagram }) => ({ id, ...diagram })),
    defects: items.flatMap((item) => item.defects),
  };
}
