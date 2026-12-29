import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { svgDefects } from "../../src/generation/checks/diagrams.ts";

describe("the example of the diagrams prompt (E03-REQ-07)", () => {
  it("follows the rules it gives", async () => {
    const prompt = await readFile(
      new URL("../../prompts/diagrams.md", import.meta.url),
      "utf8",
    );
    const [, example] = /```xml\r?\n([\s\S]*?)```/.exec(prompt) ?? [];

    expect(example).toContain("<svg");
    expect(svgDefects(String(example).trim())).toEqual([]);
  });
});
