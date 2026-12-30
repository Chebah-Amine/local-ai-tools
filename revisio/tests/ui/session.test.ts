import { describe, expect, it } from "vitest";
import {
  counts,
  judge,
  move,
  newSession,
  replayAll,
  replayMissed,
  type Session,
} from "../../src/ui/cards/session.ts";

const judgeAll = (session: Session, judgments: boolean[]) =>
  judgments.reduce(judge, session);

describe("card session", () => {
  it("starts with every card, none judged", () => {
    expect(newSession(3)).toEqual({
      judged: [null, null, null],
      series: [0, 1, 2],
      done: 0,
    });
  });

  it("counts the judgments, and judges nothing past the end", () => {
    const over = judgeAll(newSession(3), [true, false, false]);

    expect(over.done).toBe(3);
    expect(counts(over)).toEqual({ known: 1, missed: 2 });
    expect(judge(over, true)).toBe(over);
  });

  it("replays the missed cards alone, counted over all cards", () => {
    const replay = replayMissed(judgeAll(newSession(3), [false, true, false]));

    expect(replay).toMatchObject({ series: [0, 2], done: 0 });
    const over = judgeAll(replay, [true, false]);
    expect(over.judged).toEqual([true, true, false]);
    expect(counts(over)).toEqual({ known: 2, missed: 1 });
    expect(replayMissed(over).series).toEqual([2]);
  });

  it("moves along the series without judging", () => {
    const start = newSession(2);
    const past = move(move(start, 1), 1);

    expect(past).toMatchObject({ judged: [null, null], done: 2 });
    expect(move(past, 1)).toBe(past);
    expect(move(start, -1)).toBe(start);
    expect(judge(move(past, -1), true).judged).toEqual([null, true]);
  });

  it("replays all cards", () => {
    const replay = replayAll(judgeAll(newSession(2), [false, true]));

    expect(replay).toEqual({
      judged: [false, true],
      series: [0, 1],
      done: 0,
    });
  });
});
