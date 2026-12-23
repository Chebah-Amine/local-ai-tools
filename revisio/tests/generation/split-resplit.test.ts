import { describe, expect, it } from "vitest";
import {
  answerWith,
  book,
  chapters,
  cuts,
  errors,
  F,
  firstSplit,
  rawCourse,
  readCourse,
  readStatus,
  removeFile,
  run,
  settings,
} from "../fixtures/split-course.ts";

describe("--resplit (E01-REQ-09)", () => {
  it("gives each identifier once, by the largest overlap", async () => {
    await firstSplit();
    answerWith(cuts([1, "Début"], [3, "Milieu"], [4, "Fin"]));

    expect(await run("--resplit")).toBe(0);

    expect(await chapters()).toEqual([
      ["un", F, [1, 2]],
      ["milieu", F, [3]],
      ["deux", F, [4, 5, 6]],
    ]);
    expect((await readCourse()).chapters[0]?.title).toBe("Début");
    expect(await readStatus()).toMatchObject({ fullSplitStart: 1 });
    expect((await readStatus()).calls).toHaveLength(2);
  });

  it("retires a former chapter that nothing takes back", async () => {
    await firstSplit();
    answerWith(cuts([1, "Tout"]));

    expect(await run("--resplit")).toBe(0);

    expect(await chapters()).toEqual([
      ["un", F, [1, 2, 3, 4, 5, 6]],
      ["deux", F, []],
    ]);
  });

  it("refuses a range it cannot apply", async () => {
    await book("ABCDEF");
    await settings(F, ["Un", 1, 6]);
    await run();
    await removeFile(F);
    await book("ABCDEF", "Autre.pptx");

    expect(await run("--resplit")).toBe(1);

    expect(errors[0]).toMatch(/fichier inconnu « Livre 1\.pptx »/);
  });

  it("keeps the previous split on failure", async () => {
    await firstSplit();
    const before = await rawCourse();
    answerWith({ error: { code: "claude-failed", message: "boum" } });

    expect(await run("--resplit")).toBe(1);

    expect(await rawCourse()).toBe(before);
    expect(await readStatus()).toMatchObject({
      state: "failed",
      pendingDocuments: [F],
    });
    expect((await readStatus()).fullSplitStart).toBeUndefined();
  });

  it("counts the failed attempts once one succeeds (E01-REQ-26)", async () => {
    await firstSplit();
    const failed = {
      error: { code: "claude-failed" as const, message: "boum" },
    };
    answerWith(failed);
    expect(await run("--resplit")).toBe(1);
    expect((await readStatus()).resplitStart).toBe(1);
    // A run without --resplit carries it through
    expect(await run()).toBe(0);
    expect((await readStatus()).resplitStart).toBe(1);
    answerWith(failed);
    expect(await run("--resplit")).toBe(1);
    answerWith(cuts([1, "Tout"]));

    expect(await run("--resplit")).toBe(0);

    const status = await readStatus();
    expect(status.fullSplitStart).toBe(1);
    expect(status.resplitStart).toBeUndefined();
    expect(status.calls).toHaveLength(4);
  });
});

describe("--resplit of a course never split (E01-REQ-09)", () => {
  it("counts the attempts that failed", async () => {
    await book("ABCDEF");
    answerWith({ error: { code: "claude-failed", message: "boum" } });
    expect(await run()).toBe(1);
    answerWith(cuts([1, "Un"]));

    expect(await run("--resplit")).toBe(0);

    expect((await readStatus()).fullSplitStart).toBeUndefined();
  });
});
