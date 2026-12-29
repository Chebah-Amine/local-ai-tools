import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearAnswers,
  loadAnswers,
  saveAnswers,
} from "../../src/ui/quiz/progress.ts";

const KEY = "revisio:c:one:quiz";
let stored: Map<string, string>;

beforeEach(() => {
  stored = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("stored answers", () => {
  it("keeps them by course and chapter, with the hash of the quiz", () => {
    saveAnswers("c", "one", "h", [2, 0]);

    expect(JSON.parse(stored.get(KEY) ?? "")).toEqual({
      quiz: "h",
      answers: [2, 0],
    });
    expect(loadAnswers("c", "one", "h", 3)).toEqual([2, 0]);
    expect(loadAnswers("c", "two", "h", 3)).toEqual([]);
  });

  it("empties them", () => {
    saveAnswers("c", "one", "h", [2]);

    clearAnswers("c", "one");

    expect(loadAnswers("c", "one", "h", 3)).toEqual([]);
  });

  it.each([
    ["another quiz", '{"quiz":"old","answers":[0]}'],
    ["too many answers", '{"quiz":"h","answers":[0,0,0,0]}'],
    ["an answer out of range", '{"quiz":"h","answers":[4]}'],
    ["another shape", '{"answers":[0]}'],
    ["no JSON", "{"],
  ])("ignores %s", (_, value) => {
    stored.set(KEY, value);

    expect(loadAnswers("c", "one", "h", 3)).toEqual([]);
  });

  it("works without a storage that refuses everything", () => {
    const refuse = () => {
      throw new Error("refused");
    };
    vi.stubGlobal("localStorage", {
      getItem: refuse,
      setItem: refuse,
      removeItem: refuse,
    });

    expect(loadAnswers("c", "one", "h", 3)).toEqual([]);
    expect(() => saveAnswers("c", "one", "h", [1])).not.toThrow();
    expect(() => clearAnswers("c", "one")).not.toThrow();
  });
});
