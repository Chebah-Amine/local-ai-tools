import { writeFile } from "node:fs/promises";
import type {
  DiagramRenderer,
  DiagramRenderResult,
} from "../../src/generation/ports.ts";

/** A render without any text, so without layout defect. */
export const cleanRender: DiagramRenderResult = {
  ok: true,
  value: { width: 760, height: 100, boxes: [] },
};

/** Gives the renders in order, then clean ones, and writes a fake PNG. */
export function fakeDiagramRenderer(
  ...renders: DiagramRenderResult[]
): DiagramRenderer & { svgs: string[] } {
  const svgs: string[] = [];
  return {
    svgs,
    async render(svg, pngPath) {
      const render = renders[svgs.length] ?? cleanRender;
      svgs.push(svg);
      if (render.ok) await writeFile(pngPath, "png");
      return render;
    },
  };
}
