import { fileURLToPath } from "node:url";
import type { ClaudeCall } from "../../src/format/status.ts";
import { loadConfig } from "../../src/generation/config.ts";
import type {
  ClaudeClient,
  ClaudeError,
  ClaudeRequest,
} from "../../src/generation/ports.ts";

export const testConfig = await loadConfig(
  fileURLToPath(new URL("../../revisio.config.json", import.meta.url)),
);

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

/** Gives the answers in order, then one chapter per document. */
export function fakeClaude(
  ...answers: Answer[]
): ClaudeClient & { requests: ClaudeRequest<unknown>[] } {
  const requests: ClaudeRequest<unknown>[] = [];
  return {
    requests,
    async ask<T>(request: ClaudeRequest<T>) {
      const answer = answers[requests.length] ?? onePerDocument(request.input);
      requests.push(request);
      return "error" in answer
        ? { ok: false as const, error: answer.error, call: fakeCall }
        : {
            ok: true as const,
            value: request.schema.parse(answer.value),
            call: fakeCall,
          };
    },
  };
}
