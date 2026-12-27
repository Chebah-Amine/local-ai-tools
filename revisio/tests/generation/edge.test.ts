import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type BrowserServer, chromium } from "playwright-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { wrapDiagram } from "../../src/format/diagrams.ts";
import {
  createEdgeRenderer,
  edgeRenderer,
} from "../../src/generation/adapters/edge.ts";
import { findLayoutDefects } from "../../src/generation/checks/diagrams.ts";

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "revisio-edge-"));
});

afterEach(async () => {
  vi.restoreAllMocks();
  await rm(folder, { recursive: true, force: true });
});

const render = (body: string) =>
  edgeRenderer.render(
    wrapDiagram(`<svg viewBox="0 0 760 200">${body}</svg>`, 1, "light"),
    join(folder, "d1.png"),
  );

async function rendered(body: string) {
  const result = await render(body);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("edgeRenderer", () => {
  it("says that Edge is absent when it cannot be launched", async () => {
    vi.spyOn(chromium, "launchServer").mockRejectedValue(
      new Error("no msedge"),
    );

    expect(await render("")).toMatchObject({
      ok: false,
      error: { code: "edge-absent" },
    });
  });

  it("gives up on a render that never ends and kills Edge", async () => {
    const kill = vi.fn(async () => {});
    vi.spyOn(chromium, "launchServer").mockResolvedValue({
      wsEndpoint: () => "ws://unused",
      kill,
    } as unknown as BrowserServer);
    vi.spyOn(chromium, "connect").mockReturnValue(new Promise(() => {}));

    const result = await createEdgeRenderer(20).render("<svg/>", "unused.png");

    expect(result).toMatchObject({
      ok: false,
      error: { code: "render-failed" },
    });
    expect(kill).toHaveBeenCalledOnce();
  });
});

// Drives the installed Edge: local Windows only, never in CI
describe.skipIf(process.platform !== "win32" || Boolean(process.env.CI))(
  "edgeRenderer on this computer",
  { timeout: 60_000 },
  () => {
    it("gives the text boxes and a PNG (E02-REQ-10)", async () => {
      const value = await rendered('<text x="20" y="50">Stock</text>');

      expect(value).toMatchObject({ width: 760, height: 200 });
      expect(value.boxes).toEqual([expect.objectContaining({ text: "Stock" })]);
      expect(value.boxes[0]?.x).toBeCloseTo(20, 0);
      const png = await readFile(join(folder, "d1.png"));
      expect(png.subarray(1, 4).toString()).toBe("PNG");
      // The size of the frame, in the header of the image
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([760, 200]);
    });

    it("finds a text that leaves the frame", async () => {
      const value = await rendered(
        '<g transform="translate(600 0)"><text x="100" y="50">Beaucoup trop loin</text></g>',
      );

      expect(findLayoutDefects(value)).toEqual([
        "texte « Beaucoup trop loin » hors du cadre",
      ]);
    });

    it.each([
      [
        "two texts",
        '<text x="20" y="50">Premier</text><text x="30" y="55">Second</text>',
      ],
      [
        "two lines of one text",
        '<text x="20" y="50"><tspan x="20">Premier</tspan><tspan x="20" dy="4">Second</tspan></text>',
      ],
      [
        "the characters beside a tspan",
        '<text x="20" y="50">Premier<tspan x="30">Second</tspan></text>',
      ],
    ])("finds the overlap of %s", async (_, body) => {
      expect(findLayoutDefects(await rendered(body))).toEqual([
        "textes « Premier » et « Second » qui se chevauchent",
      ]);
    });

    it("accepts lines 20 units apart and parts of one line", async () => {
      const value = await rendered(
        [
          '<text x="20" y="50">Première ligne</text>',
          '<text x="20" y="70">Deuxième ligne</text>',
          '<text x="20" y="110"><tspan x="20">Trois</tspan><tspan x="20" dy="20">Quatre</tspan></text>',
          '<text x="20" y="170">Débit <tspan class="strong">net</tspan> entrant</text>',
        ].join(""),
      );

      expect(value.boxes).toHaveLength(7);
      expect(findLayoutDefects(value)).toEqual([]);
    });
  },
);
