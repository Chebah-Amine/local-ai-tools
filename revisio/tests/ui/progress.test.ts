import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadSession, saveSession } from "../../src/ui/cards/progress.ts";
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

  it("keeps a skipped question as null", () => {
    saveAnswers("c", "one", "h", [null, 3]);

    expect(loadAnswers("c", "one", "h", 3)).toEqual([null, 3]);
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

describe("stored cards session", () => {
  const session = { judged: [true, false, null], series: [0, 1, 2], done: 2 };
  const fresh = { judged: [null, null, null], series: [0, 1, 2], done: 0 };
  const cardsKey = "revisio:c:one:cards";
  const value = (change: object) =>
    JSON.stringify({ cards: "h", ...session, ...change });

  it("is kept by course and chapter, with the hash of the cards", () => {
    saveSession("c", "one", "h", session);

    expect(stored.get(cardsKey)).toBe(value({}));
    expect(loadSession("c", "one", "h", 3)).toEqual(session);
    expect(loadSession("c", "two", "h", 3)).toEqual(fresh);
  });

  it.each([
    ["other cards", value({ cards: "old" })],
    ["another number of cards", value({ judged: [true, false] })],
    ["a card out of range", value({ series: [0, 1, 3] })],
    ["a card twice", value({ series: [0, 2, 2] })],
    ["an empty series", value({ series: [], done: 0 })],
    ["more judged than the series", value({ done: 4 })],
    ["another shape", '{"cards":"h"}'],
    ["no JSON", "{"],
  ])("starts afresh with %s", (_, text) => {
    stored.set(cardsKey, text);

    expect(loadSession("c", "one", "h", 3)).toEqual(fresh);
  });

  it("works without a storage that refuses everything", () => {
    const refuse = () => {
      throw new Error("refused");
    };
    vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse });

    expect(loadSession("c", "one", "h", 3)).toEqual(fresh);
    expect(() => saveSession("c", "one", "h", session)).not.toThrow();
  });
});
