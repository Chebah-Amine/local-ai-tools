import { describe, expect, it } from "vitest";
import { hue } from "../../src/ui/screens/hue.ts";

describe("chapter colour (E05-REQ-07)", () => {
  it("starts again after the sixth chapter", () => {
    expect([0, 5, 6, 11, 12].map(hue)).toEqual(["h1", "h6", "h1", "h6", "h1"]);
  });
});
