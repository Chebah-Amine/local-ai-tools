import { describe, expect, it } from "vitest";
import { hue, hueNumber } from "../../src/ui/screens/hue.ts";

describe("chapter colour (E05-REQ-07)", () => {
  it("starts again after the sixth chapter", () => {
    expect([0, 5, 6, 11, 12].map(hue)).toEqual(["h1", "h6", "h1", "h6", "h1"]);
    expect([5, 6].map(hueNumber)).toEqual([6, 1]);
  });
});
