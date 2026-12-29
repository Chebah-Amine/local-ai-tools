import { fileURLToPath } from "node:url";
import type { ClaudeCall } from "../../src/format/status.ts";
import { loadConfig } from "../../src/generation/config.ts";
import type {
  ClaudeClient,
  ClaudeError,
  ClaudeRequest,
} from "../../src/generation/ports.ts";

export const testConfig = {
  ...(await loadConfig(
    fileURLToPath(new URL("../../revisio.config.json", import.meta.url)),
  )),
  // One chapter at a time: the answers below are given in call order
  concurrency: 1,
};

export type Answer = { value: unknown } | { error: ClaudeError };

export const fakeCall: ClaudeCall = {
  support: "course",
  step: "chapters",
  model: "opus",
  effort: "medium",
  outputTokens: 100,
  thinkingTokens: 10,
  inputTokens: 1000,
  cacheReadTokens: 0,
  cacheCreationTokens: 0,
  durationMs: 5,
  unknown: false,
};

/** One chapter per document of the request. */
function onePerDocument(input: string): Answer {
  const { documents } = JSON.parse(input) as {
    documents: { document: number; file: string }[];
  };
  return {
    value: {
      chapters: documents.map(({ document, file }) => ({
        document,
        firstSlide: 1,
        title: `Chapitre ${file}`,
      })),
    },
  };
}

/** Notes that cite nothing, so that they fit any chapter. */
const complementNotes: Answer = {
  value: {
    sections: [
      {
        title: "Section",
        elements: [
          {
            nature: "complement",
            block: { kind: "paragraph", text: "Explication" },
          },
        ],
      },
    ],
  },
};

/** One diagram citing the first element of the notes it may cite. */
function oneDiagram(input: string): Answer {
  const { notes } = JSON.parse(input) as {
    notes: { elements: { id: string; nature: string }[] }[];
  };
  const cited = notes
    .flatMap((section) => section.elements)
    .find((element) => element.nature !== "complement");
  return {
    value: {
      diagrams: [
        {
          title: "Schéma",
          idea: "Idée",
          alt: "Texte alternatif",
          elements: [cited?.id],
          svg: '<svg viewBox="0 0 760 100"><rect class="box" x="10" y="10" width="200" height="60"/><text x="20" y="45">Stock</text></svg>',
        },
      ],
    },
  };
}

/** Accepts every diagram it is asked to judge. */
function acceptAll(input: string): Answer {
  const { diagrams } = JSON.parse(input) as { diagrams: { id: string }[] };
  return { value: { verdicts: diagrams.map(({ id }) => verdict(id)) } };
}

export const verdict = (id: string, change: object = {}) => ({
  id,
  idea: true,
  exact: true,
  readable: true,
  beyondWords: true,
  ...change,
});

/** One question citing the first element of the notes it is given. */
function oneQuestion(input: string): Answer {
  const { notes } = JSON.parse(input) as {
    notes: { elements: { id: string }[] }[];
  };
  return {
    value: {
      questions: [
        {
          statement: "Question ?",
          choices: ["Un", "Deux", "Trois", "Quatre"],
          answer: 0,
          explanation: "Explication.",
          elements: [notes[0]?.elements[0]?.id],
        },
      ],
    },
  };
}

/** One card citing the first element of the notes it is given. */
function oneCard(input: string): Answer {
  const { notes } = JSON.parse(input) as {
    notes: { elements: { id: string }[] }[];
  };
  return {
    value: {
      cards: [
        {
          front: "Terme ?",
          back: "Réponse.",
          elements: [notes[0]?.elements[0]?.id],
        },
      ],
    },
  };
}

/** What a step gets when no answer is given for it. */
function defaultAnswer({ step, input }: ClaudeRequest<unknown>): Answer {
  if (step === "notes") return complementNotes;
  if (step === "review") return { value: { defects: [] } };
  if (step === "repair") return { value: { repairs: [] } };
  if (step === "diagrams") return oneDiagram(input);
  if (step === "diagrams-review") return acceptAll(input);
  if (step === "diagrams-repair") return { value: { repairs: [] } };
  if (step === "quiz") return oneQuestion(input);
  if (step === "quiz-review") return { value: { defects: [] } };
  if (step === "quiz-repair") return { value: { repairs: [] } };
  if (step === "cards") return oneCard(input);
  if (step === "cards-review") return { value: { defects: [] } };
  if (step === "cards-repair") return { value: { repairs: [] } };
  return onePerDocument(input);
}

/**
 * Gives the answers in order, then one chapter per document, notes made of one
 * complement, a review without defect, an empty repair, one diagram, its
 * acceptance, an empty diagram repair, one question, a review without defect,
 * an empty quiz repair, one card, a review without defect and an empty card
 * repair.
 */
export function fakeClaude(
  ...answers: Answer[]
): ClaudeClient & { requests: ClaudeRequest<unknown>[] } {
  const requests: ClaudeRequest<unknown>[] = [];
  return {
    requests,
    async ask<T>(request: ClaudeRequest<T>) {
      const answer = answers[requests.length] ?? defaultAnswer(request);
      requests.push(request);
      const call = {
        ...fakeCall,
        support: request.support,
        step: request.step,
      };
      if ("error" in answer) {
        return { ok: false as const, error: answer.error, call };
      }
      // As the real client does with an answer outside the schema
      const parsed = request.schema.safeParse(answer.value);
      return parsed.success
        ? { ok: true as const, value: parsed.data, call }
        : {
            ok: false as const,
            error: {
              code: "invalid-output" as const,
              message: `La réponse de Claude ne suit pas le schéma : ${parsed.error.message}`,
            },
            call,
          };
    },
  };
}

/** A code that does not change between runs. */
export const fakeCodeVersion = { fingerprint: async () => "code" };
