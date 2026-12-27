import { type BrowserServer, chromium } from "playwright-core";
import type { DiagramRenderer, TextBox } from "../ports.ts";

/**
 * Runs in the page: one box per element that writes characters, in the units of
 * the frame. A line split in `tspan` elements gives one box per part.
 */
function measureLines(): TextBox[] {
  const root = document.documentElement as unknown as SVGSVGElement;
  const writes = (node: ChildNode) =>
    node.nodeType === Node.TEXT_NODE && Boolean(node.textContent?.trim());
  // Characters written beside a `tspan` get their own, which moves nothing
  for (const element of root.querySelectorAll("text, tspan")) {
    if (element.children.length === 0) continue;
    for (const node of [...element.childNodes].filter(writes)) {
      const part = document.createElementNS(root.namespaceURI, "tspan");
      node.replaceWith(part);
      part.append(node);
    }
  }
  return [...root.querySelectorAll<SVGTextContentElement>("text, tspan")]
    .filter((element) => [...element.childNodes].some(writes))
    .flatMap((element) => {
      // A `tspan` is measured in the coordinates of its `text`
      const matrix = element.closest("text")?.getCTM();
      if (!matrix) return [];
      const { x, y, width, height } = element.getBBox();
      const corners = [
        new DOMPoint(x, y),
        new DOMPoint(x + width, y),
        new DOMPoint(x, y + height),
        new DOMPoint(x + width, y + height),
      ].map((point) => point.matrixTransform(matrix));
      const across = corners.map((point) => point.x);
      const down = corners.map((point) => point.y);
      return [
        {
          text: (element.textContent ?? "").trim(),
          x: Math.min(...across),
          y: Math.min(...down),
          width: Math.max(...across) - Math.min(...across),
          height: Math.max(...down) - Math.min(...down),
        },
      ];
    });
}

const RENDER_TIMEOUT_MS = 30_000;
// A failure message may quote the whole diagram
const MAX_MESSAGE_LENGTH = 300;

async function draw(endpoint: string, svg: string, pngPath: string) {
  const browser = await chromium.connect(endpoint);
  // The diagram comes from the model: it runs no script and reaches nothing
  const context = await browser.newContext({
    javaScriptEnabled: false,
    offline: true,
  });
  const page = await context.newPage();
  // As a document of its own, like the `<img>` of the interface
  await page.goto(
    `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
  );
  const { width, height } = await page.evaluate(() => {
    const root = document.documentElement as unknown as SVGSVGElement;
    const frame = root.viewBox.baseVal;
    return { width: frame.width, height: frame.height };
  });
  await page.setViewportSize({
    width: Math.ceil(width),
    height: Math.ceil(height),
  });
  const boxes = await page.evaluate(measureLines);
  await page.screenshot({ path: pngPath });
  return { width, height, boxes };
}

/** Renders diagrams with the installed Edge, without any download. */
export const createEdgeRenderer = (
  timeoutMs = RENDER_TIMEOUT_MS,
): DiagramRenderer => ({
  async render(svg, pngPath) {
    let server: BrowserServer;
    try {
      server = await chromium.launchServer({
        channel: "msedge",
        chromiumSandbox: true,
      });
    } catch (error) {
      return {
        ok: false,
        error: { code: "edge-absent", message: String(error) },
      };
    }
    let timer: NodeJS.Timeout | undefined;
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`rendu de plus de ${timeoutMs} ms`)),
        timeoutMs,
      );
    });
    try {
      const value = await Promise.race([
        draw(server.wsEndpoint(), svg, pngPath),
        deadline,
      ]);
      return { ok: true, value };
    } catch (error) {
      return {
        ok: false,
        error: {
          code: "render-failed",
          message: String(error).slice(0, MAX_MESSAGE_LENGTH),
        },
      };
    } finally {
      clearTimeout(timer);
      // Killed, not closed: a stuck page would never let it close
      await server.kill().catch(() => {});
    }
  },
});

export const edgeRenderer = createEdgeRenderer();
