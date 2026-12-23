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

/** What a step gets when no answer is given for it. */
function defaultAnswer({ step, input }: ClaudeRequest<unknown>): Answer {
  if (step === "notes") return complementNotes;
  if (step === "review") return { value: { defects: [] } };
  if (step === "repair") return { value: { repairs: [] } };
  return onePerDocument(input);
}

/**
 * Gives the answers in order, then one chapter per document, notes made of one
 * complement, a review without defect and an empty repair.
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
