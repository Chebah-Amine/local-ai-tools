import type {
  ClaudeCall,
  CourseStatus,
  Runs,
  SupportStatus,
} from "../../format/status.ts";
import { SUPPORTS, type Support } from "../../format/supports.ts";

/** OKR-2: output tokens of a course, diagrams left out (AD-10). */
export const TOKEN_OBJECTIVE = 42_000;

/** What `content/` holds for one support of one chapter. */
export type SupportState = {
  /** `invalid` when the status file cannot be read. */
  status: SupportStatus | "invalid" | undefined;
  /** A valid support file is there. */
  hasFile: boolean;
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
  withoutDiagrams: number;
  withDiagrams: number;
  input: number;
  cacheRead: number;
  cacheCreation: number;
  /** Counted calls for which Claude reported no token count. */
  unknownCalls: number;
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
): ClaudeCall[] {
  if (status === "invalid") {
    score.unreadable++;
    if (!hasFile) score.missing++;
    return [];
  }
  // Without a status, the support is still to generate (AD-11)
  if (!status) {
    score.missing++;
    return [];
  }
  if (!hasFile) {
    score.missing++;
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
  chapters: Record<Support, SupportState>[],
): Score {
  const detectionCalls = split?.calls.slice(split.fullSplitStart ?? 0) ?? [];
  const counted = [...detectionCalls];
  const supports = {} as Record<Support, SupportScore>;
  // Unknown diagram calls leave the score compared to the objective exact
  let unknownDiagrams = 0;
  for (const support of SUPPORTS) {
    const score = {
      output: 0,
      missing: 0,
      lost: 0,
      unreadable: 0,
      pending: 0,
    };
    for (const chapter of chapters) {
      const calls = countSupport(chapter[support], score, support);
      score.output += total(calls, "outputTokens");
      counted.push(...calls);
      if (support === "diagrams") {
        unknownDiagrams += calls.filter((call) => call.unknown).length;
      }
    }
    supports[support] = score;
  }
  const withDiagrams = total(counted, "outputTokens");
  const unknownCalls = counted.filter((call) => call.unknown).length;

  const blockers: string[] = [];
  if (!split) blockers.push("détection illisible");
  else if (split.pendingDocuments.length > 0) {
    blockers.push("découpage en attente");
  }
  if (chapters.length === 0) blockers.push("aucun chapitre");
  const objective = (["notes", "quiz", "cards"] as const).map(
    (support) => supports[support],
  );
  if (objective.some((item) => item.missing > 0)) {
    blockers.push("supports manquants");
  }
  if (objective.some((item) => item.lost + item.unreadable > 0)) {
    blockers.push("comptes perdus ou illisibles");
  }
  if (unknownCalls > unknownDiagrams) blockers.push("appels sans compte");

  return {
    detection: split && total(detectionCalls, "outputTokens"),
    supports,
    withoutDiagrams: withDiagrams - supports.diagrams.output,
    withDiagrams,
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
