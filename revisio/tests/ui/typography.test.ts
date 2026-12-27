import { describe, expect, it } from "vitest";
import { noBreak } from "../../src/ui/notes/typography.ts";

describe("noBreak", () => {
  it.each([":", ";", "!", "?", "»", "%", "→"])(
    "replaces the space before %s",
    (mark) => {
      expect(noBreak(`a ${mark} b`)).toBe(`a\u00a0${mark} b`);
    },
  );

  it("replaces the space after an opening quote", () => {
    expect(noBreak("« mot »")).toBe("«\u00a0mot\u00a0»");
  });

  it("looks past a bold marker", () => {
    expect(noBreak("a **→ b** **«** c")).toBe("a\u00a0**→ b** **«**\u00a0c");
  });

  it("leaves a code span as written", () => {
    expect(noBreak("`a ? b : c` !")).toBe("`a ? b : c`\u00a0!");
  });

  it("adds no space where there was none", () => {
    expect(noBreak("a: b? «c» 5% x→y")).toBe("a: b? «c» 5% x→y");
  });
});
