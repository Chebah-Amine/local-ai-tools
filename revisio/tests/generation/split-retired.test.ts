import { describe, expect, it } from "vitest";
import type { Answer } from "../fixtures/claude.ts";
import {
  answerWith,
  book,
  chapters,
  claude,
  cuts,
  errors,
  F,
  firstSplit,
  logs,
  parts,
  rawCourse,
  readCourse,
  readStatus,
  removeFile,
  request,
  run,
  slideIdsOf,
} from "../fixtures/split-course.ts";

describe("retired chapters (E01-REQ-09)", () => {
  it("names them on every run and keeps them", async () => {
    await firstSplit();
    await book("ABC");

    expect(await run()).toBe(0);
    expect(await run()).toBe(0);

    expect(claude.requests).toEqual([]);
    expect(logs.slice(-4)).toEqual([
      "Chapitres : 1",
      `- Un [un] : « ${F} », diapos 1 à 3`,
      "Chapitres retirés : 1",
      `- Deux [deux] : « ${F} »`,
    ]);
    expect((await readCourse()).chapters[1]).toMatchObject({
      id: "deux",
      slides: [],
    });
  });

  it("keeps a removed document until it comes back", async () => {
    await firstSplit();
    await book("GH", "Livre 2.pptx");
    await run();
    claude.requests.length = 0;
    const before = await readCourse();
    await removeFile("Livre 2.pptx");
    await run();
    expect((await readCourse()).documents[1]).toMatchObject({
      file: "Livre 2.pptx",
      slides: [],
    });
    await book("GH", "Retour.pptx");

    expect(await run()).toBe(0);

    expect(claude.requests).toEqual([]);
    const after = await readCourse();
    expect(after.documents.map((item) => item.file)).toEqual([
      F,
      "Retour.pptx",
    ]);
    expect(after.documents[1]?.slides).toEqual(before.documents[1]?.slides);
    expect(after.chapters.map((item) => item.slides)).toEqual(
      before.chapters.map((item) => item.slides),
    );
  });

  it("revives one whose slides all come back in order", async () => {
    await firstSplit();
    const before = await readCourse();
    await book("ABC");
    await run();
    await book("ABCDEF");

    expect(await run()).toBe(0);

    expect(claude.requests).toEqual([]);
    expect(await readCourse()).toEqual(before);
  });

  it("keeps the identifiers of a chapter moved before another", async () => {
    await firstSplit();
    const before = (await readCourse()).chapters;
    await book("DEFABC");

    expect(await run()).toBe(0);

    expect(claude.requests).toEqual([]);
    const after = (await readCourse()).chapters;
    expect(after).toEqual([before[1], before[0]]);
  });

  it("never gives a new slide the identifier of a returning one", async () => {
    await firstSplit();
    await book("ABC");
    await run();
    await book("ABCDEFD");
    answerWith(parts({ run: 1, firstSlide: 7, chapter: "deux" }));

    expect(await run()).toBe(0);

    const ids = (await slideIdsOf("deux")) ?? [];
    expect(ids).toHaveLength(4);
    expect(ids[3]).toBe(`${ids[0]}-2`);
  });

  it("does not revive one whose slides moved to another chapter", async () => {
    await firstSplit();
    answerWith(cuts([1, "Tout"]));
    await run("--resplit");
    await book("ABC");
    await run();
    await book("ABCDEF");
    answerWith(parts({ run: 1, firstSlide: 4, chapter: "un" }));

    expect(await run()).toBe(0);

    expect(claude.requests).toHaveLength(1);
    expect(await chapters()).toEqual([
      ["un", F, [1, 2, 3, 4, 5, 6]],
      ["deux", F, []],
    ]);
  });

  it("treats a partial return as added slides", async () => {
    await firstSplit();
    const former = await slideIdsOf("deux");
    await book("ABC");
    await run();
    await book("ABCDE");
    answerWith(parts({ run: 1, firstSlide: 4, chapter: "deux" }));

    expect(await run()).toBe(0);

    expect(claude.requests).toHaveLength(1);
    expect(request(0).runs[0].candidates).toContainEqual({
      chapter: "deux",
      title: "Deux",
      place: "empty",
    });
    expect(await slideIdsOf("deux")).toEqual(
      former?.slice(0, 2).map((id) => `${id}-2`),
    );
  });
});

describe("failed calls (E01-REQ-09)", () => {
  it.each<[string, Answer[]]>([
    ["is_error", [{ error: { code: "claude-failed", message: "boum" } }]],
    ["a refused placement", [parts(), parts(), parts()]],
  ])("keep course.json intact on %s", async (_, answers) => {
    await firstSplit();
    const before = await rawCourse();
    await book("ABCDEFX");
    answerWith(...answers);

    expect(await run()).toBe(1);

    expect(await rawCourse()).toBe(before);
    expect(errors.join(" ")).toContain("Découpage échoué.");
    expect(await readStatus()).toMatchObject({
      state: "failed",
      pendingDocuments: [F],
    });
    expect((await readStatus()).calls).toHaveLength(1 + answers.length);
  });
});
