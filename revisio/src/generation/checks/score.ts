import type {
  ClaudeCall,
  CourseStatus,
  Runs,
  SupportStatus,
} from "../../format/status.ts";
import { SUPPORTS, type Support } from "../../format/supports.ts";

/** OKR-2: output tokens of quiz and cards for four chapters (AD-10). */
const TIERS = [
  { name: "Passable", tokens: 39_500 },
  { name: "Bon", tokens: 34_000 },
  { name: "Excellent", tokens: 28_000 },
] as const;

/** The supports the score counts; the others are shown apart. */
const SCORED: readonly Support[] = ["quiz", "cards"];

/** What `content/` holds for one support of one chapter. */
export type SupportState = {
  /** `invalid` when the status file cannot be read. */
  status: SupportStatus | "invalid" | undefined;
  /** A valid support file is there. */
  hasFile: boolean;
  /** Questions of a valid quiz file, or cards of a valid cards file. */
  items?: number | undefined;
};

export type ChapterState = {
  supports: Record<Support, SupportState>;
  /** Its ready sheet holds Compléments only: no quiz nor cards to expect. */
  complementsOnly: boolean;
};

export type SupportScore = {
  output: number;
  /** Chapters without this support. */
  missing: number;
  /** Chapters whose current version has no count left. */
  lost: number;
  /** Chapters whose status file cannot be read. */
  unreadable: number;
  /** Output of failed updates, counted with the next version. */
  pending: number;
};

export type Score = {
  /** Absent when `course.status.json` cannot be read. */
  detection: number | undefined;
  supports: Record<Support, SupportScore>;
  /** Questions of the quiz of the chapters. */
  questions: number;
  /** Cards of the chapters. */
  cards: number;
  /** Output of quiz and cards. */
  total: number;
  /** Chapters the objective is about: those with something to ask. */
  chapters: number;
  /** The tiers, prorated to the number of chapters. */
  tiers: { name: string; tokens: number }[];
  /** The best tier the total reaches; none when all are exceeded. */
  reached: string | undefined;
  input: number;
  cacheRead: number;
  cacheCreation: number;
  /** Calls for which Claude reported no token count, in and out of the score. */
  unknownCalls: { scored: number; apart: number };
  /** Why the score cannot be compared to the objective; empty when it can. */
  blockers: string[];
};

const total = (calls: ClaudeCall[], key: "outputTokens" | "inputTokens") =>
  calls.reduce((sum, call) => sum + call[key], 0);

/** The calls of one support of one chapter that the score counts. */
function countSupport(
  { status, hasFile }: SupportState,
  score: SupportScore,
  support: Support,
  expected: boolean,
): ClaudeCall[] {
  const missing = expected ? 1 : 0;
  if (status === "invalid") {
    score.unreadable++;
    if (!hasFile) score.missing += missing;
    return [];
  }
  // Without a status, the support is still to generate (AD-11)
  if (!status) {
    score.missing += missing;
    return [];
  }
  if (!hasFile) {
    score.missing += missing;
    return [...(status.readyCalls ?? []), ...status.calls];
  }
  if (status.state === "ready") return status.calls;
  // Diagrams published in part (AD-9): their calls are their cost
  if (support === "diagrams" && !status.readyCalls) return status.calls;
  score.pending += total(status.calls, "outputTokens");
  if (!status.readyCalls) score.lost++;
  return status.readyCalls ?? [];
}

/** The token score of a course, from the states of its current chapters. */
export function computeScore(
  split: CourseStatus | undefined,
  chapters: ChapterState[],
): Score {
  const detectionCalls = split?.calls.slice(split.fullSplitStart ?? 0) ?? [];
  const counted = [...detectionCalls];
  const supports = {} as Record<Support, SupportScore>;
  const scored: ClaudeCall[] = [];
  for (const support of SUPPORTS) {
    const score = {
      output: 0,
      missing: 0,
      lost: 0,
      unreadable: 0,
      pending: 0,
    };
    for (const { supports: states, complementsOnly } of chapters) {
      const expected = !(complementsOnly && SCORED.includes(support));
      const calls = countSupport(states[support], score, support, expected);
      score.output += total(calls, "outputTokens");
      counted.push(...calls);
      if (SCORED.includes(support)) scored.push(...calls);
    }
    supports[support] = score;
  }
  const unknown = (calls: ClaudeCall[]) =>
    calls.filter((call) => call.unknown).length;
  const unknownCalls = {
    scored: unknown(scored),
    apart: unknown(counted) - unknown(scored),
  };
  const output = total(scored, "outputTokens");
  const asked = chapters.filter((chapter) => !chapter.complementsOnly).length;
  const items = (support: Support) =>
    chapters.reduce((sum, { supports: states }) => {
      const { status, items: count } = states[support];
      return sum + (status ? (count ?? 0) : 0);
    }, 0);
  const tiers = TIERS.map(({ name, tokens }) => ({
    name,
    tokens: Math.floor((tokens * asked) / 4),
  }));

  const blockers: string[] = [];
  if (!split) blockers.push("détection illisible");
  else if (split.pendingDocuments.length > 0) {
    blockers.push("découpage en attente");
  }
  if (asked === 0) blockers.push("aucun chapitre");
  const objective = SCORED.map((support) => supports[support]);
  if (objective.some((item) => item.missing > 0)) {
    blockers.push("supports manquants");
  }
  if (objective.some((item) => item.lost + item.unreadable > 0)) {
    blockers.push("comptes perdus ou illisibles");
  }
  if (unknownCalls.scored > 0) blockers.push("appels sans compte");

  return {
    detection: split && total(detectionCalls, "outputTokens"),
    supports,
    questions: items("quiz"),
    cards: items("cards"),
    total: output,
    chapters: asked,
    tiers,
    // From the strictest tier
    reached: tiers.findLast((tier) => output <= tier.tokens)?.name,
    input: total(counted, "inputTokens"),
    cacheRead: counted.reduce((sum, call) => sum + call.cacheReadTokens, 0),
    cacheCreation: counted.reduce(
      (sum, call) => sum + call.cacheCreationTokens,
      0,
    ),
    unknownCalls,
    blockers,
  };
}

export type InterfaceProof =
  | { state: "unchanged" }
  | { state: "changed" }
  | { state: "unproven"; reason: string };

/** OKR-1: whether the interface code stayed the same over all the runs. */
export function compareRuns(runs: Runs["runs"]): InterfaceProof {
  const noted = runs.flatMap(({ start, end }) => [start, end]);
  const known = new Set(noted.filter((item) => typeof item === "string"));
  if (known.size > 1) return { state: "changed" };
  const unproven = (reason: string): InterfaceProof => ({
    state: "unproven",
    reason,
  });
  if (runs.length === 0) return unproven("aucune exécution notée");
  if (noted.includes(undefined))
    return unproven("une exécution sans fin notée");
  if (noted.includes(null))
    return unproven("empreinte git indisponible ou génération non notée");
  return { state: "unchanged" };
}
