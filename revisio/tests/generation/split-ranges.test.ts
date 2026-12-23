import { describe, expect, it } from "vitest";
import {
  answerWith,
  book,
  chapters,
  claude,
  cuts,
  errors,
  F,
  firstSplit,
  parts,
  rawCourse,
  readCourse,
  readStatus,
  removeFile,
  request,
  run,
  settings,
} from "../fixtures/split-course.ts";

describe("changed ranges (E01-REQ-09)", () => {
  it("splits that document again when a range is added", async () => {
    await firstSplit();
    await book("GH", "Livre 2.pptx");
    await run();
    await settings(F, ["Choisi", 3, 4]);
    answerWith(cuts([1, "Un"], [3, "x"], [5, "Deux"]));

    expect(await run()).toBe(0);

    expect(request(0).documents).toMatchObject([{ document: 1 }]);
    expect(request(0).documents).toHaveLength(1);
    expect(await chapters()).toEqual([
      ["un", F, [1, 2]],
      ["choisi", F, [3, 4]],
      ["deux", F, [5, 6]],
      ["chapitre-livre-2-pptx", "Livre 2.pptx", [1, 2]],
    ]);
  });

  it("makes no call when the ranges cover the document", async () => {
    await firstSplit();
    await settings(F, ["A", 1, 2], ["B", 3, 6]);

    expect(await run()).toBe(0);

    expect(claude.requests).toEqual([]);
    expect(await chapters()).toEqual([
      ["un", F, [1, 2]],
      ["deux", F, [3, 4, 5, 6]],
    ]);
  });

  it("splits the document again when a range is removed", async () => {
    await book("ABCDEF");
    await settings(F, ["Un", 1, 3], ["Deux", 4, 6]);
    await run();
    await removeFile("revisio.json");
    answerWith(cuts([1, "Tout"]));

    expect(await run()).toBe(0);

    expect(claude.requests).toHaveLength(1);
    expect((await readCourse()).ranges).toEqual([]);
  });

  it("fails without any call on a range out of bounds", async () => {
    await firstSplit();
    const before = await rawCourse();
    await settings(F, ["x", 1, 9]);

    expect(await run()).toBe(1);

    expect(claude.requests).toEqual([]);
    expect(errors[0]).toMatch(/hors des diapos 1 à 6/);
    expect(await rawCourse()).toBe(before);
    expect((await readStatus()).pendingDocuments).toEqual([F]);
  });
});

describe("ranges left as they were (E01-REQ-09)", () => {
  const applied = async () => {
    await book("ABCDEF");
    await settings(F, ["Un", 1, 3], ["Deux", 4, 6]);
    await run();
  };

  it.each([
    ["shifted", "XABCDEF"],
    ["out of bounds", "ABCD"],
  ])("are not applied again when %s; titles follow", async (_, letters) => {
    await applied();
    await book(letters);
    await settings(F, ["Premier", 1, 3], ["Second", 4, 6]);
    answerWith(parts({ run: 1, firstSlide: 1, chapter: "un" }));

    expect(await run()).toBe(0);

    expect((await readCourse()).chapters.map((item) => item.title)).toEqual([
      "Premier",
      "Second",
    ]);
  });

  it.each([F, "Autre.pptx"])(
    "follow a renamed file when revisio.json names « %s »",
    async (named) => {
      await applied();
      await removeFile(F);
      await book("ABCDEF", "Autre.pptx");
      await settings(named, ["Un", 1, 3], ["Deux", 4, 6]);

      expect(await run()).toBe(0);
      expect(await run()).toBe(0);

      expect(claude.requests).toEqual([]);
      expect(await chapters()).toEqual([
        ["un", "Autre.pptx", [1, 2, 3]],
        ["deux", "Autre.pptx", [4, 5, 6]],
      ]);
    },
  );
});

describe("entry without ranges (E01-REQ-09)", () => {
  it("may keep the former name of a renamed file", async () => {
    await book("ABCDEF");
    await settings(F);
    answerWith(cuts([1, "Un"], [4, "Deux"]));
    expect(await run()).toBe(0);
    await removeFile(F);
    await book("ABCDEF", "Autre.pptx");

    expect(await run()).toBe(0);
    expect(await run()).toBe(0);

    expect(errors).toEqual([]);
  });
});

describe("revisio.json renamed after its file (E01-REQ-09)", () => {
  it("is not a change of ranges", async () => {
    await book("ABCDEF");
    await settings(F, ["Un", 1, 3], ["Deux", 4, 6]);
    await run();
    await removeFile(F);
    await book("ABCDEF", "Autre.pptx");
    await run();
    await settings("Autre.pptx", ["Un", 1, 3], ["Deux", 4, 6]);

    expect(await run()).toBe(0);

    expect(claude.requests).toEqual([]);
    expect((await readCourse()).ranges).toMatchObject([
      { document: "Autre.pptx" },
      { document: "Autre.pptx" },
    ]);
  });
});
