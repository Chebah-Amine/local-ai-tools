import { createHash } from "node:crypto";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { getDocumentProxy, renderPageAsImage } from "unpdf";
import type { Slide } from "./pptx.ts";

export type PdfReadResult =
  | { ok: true; value: { slides: Slide[]; images: Uint8Array[] } }
  | UnreadablePdf;

type Pdf = Awaited<ReturnType<typeof getDocumentProxy>>;
/** Vertical extent of a line of pixels, from the top of the rendered page. */
type Band = { top: number; bottom: number };

const SCALE = 2;
// Share of the page height, at the top and at the bottom, that holds numbering
const MARGIN = 0.1;
// `7`, `7 / 12` or `Page 7`
const PRINTED_NUMBER = /^\s*(?:page\s*)?\d+(?:\s*\/\s*\d+)?\s*$/i;

/**
 * Text of one page without its printed number, and where that number is drawn:
 * an inserted page shifts the numbers, not the content.
 */
async function readText(
  pdf: Pdf,
  position: number,
): Promise<{ text: string; numberBands: Band[] }> {
  const page = await pdf.getPage(position);
  const viewport = page.getViewport({ scale: SCALE });
  const items = (await page.getTextContent()).items.flatMap((item) => {
    if (!("str" in item)) return [];
    const [a, b, c, d, x, y] = item.transform as number[] as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    // Corners of the text box, with room for what overshoots it
    const along = item.width / (Math.hypot(a, b) || 1);
    const up = item.height / (Math.hypot(c, d) || 1);
    const corners = [0, along].flatMap((u) =>
      [-0.3 * up, 1.1 * up].map(
        (v) =>
          viewport.convertToViewportPoint(
            x + a * u + c * v,
            y + b * u + d * v,
          ) as [number, number],
      ),
    );
    const xs = corners.map(([cornerX]) => cornerX);
    const ys = corners.map(([, cornerY]) => cornerY);
    const box = {
      left: Math.min(...xs),
      right: Math.max(...xs),
      top: Math.min(...ys),
      bottom: Math.max(...ys),
    };
    return [{ str: item.str, hasEOL: item.hasEOL, box }];
  });

  const numberBands: Band[] = [];
  let text = "";
  for (const item of items) {
    const { left, right, top, bottom } = item.box;
    const middle = (top + bottom) / 2 / viewport.height;
    // A number that touches other text on its line is part of that line
    const isAlone = () =>
      !items.some(
        (other) =>
          other !== item &&
          other.str.trim() !== "" &&
          other.box.top < bottom &&
          other.box.bottom > top &&
          Math.max(other.box.left - right, left - other.box.right) <
            bottom - top,
      );

    if (
      PRINTED_NUMBER.test(item.str) &&
      (middle < MARGIN || middle > 1 - MARGIN) &&
      isAlone()
    ) {
      numberBands.push({ top, bottom });
    } else {
      text += item.str;
    }
    if (item.hasEOL) text += "\n";
  }

  const lines = text
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim());
  return { text: lines.filter(Boolean).join("\n"), numberBands };
}

/** Hash of the text and of the rendered pixels, printed number erased. */
async function fingerprintOf(
  text: string,
  png: Uint8Array,
  numberBands: Band[],
): Promise<string> {
  const image = await loadImage(png);
  const canvas = createCanvas(image.width, image.height);
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0);
  context.fillStyle = "white";
  for (const { top, bottom } of numberBands) {
    const start = Math.floor(top);
    context.fillRect(0, start, image.width, Math.ceil(bottom) - start);
  }
  return createHash("sha256")
    .update(JSON.stringify([text, image.width, image.height]))
    .update(context.getImageData(0, 0, image.width, image.height).data)
    .digest("hex");
}

async function readPages(pdf: Pdf) {
  const slides: Slide[] = [];
  const images: Uint8Array[] = [];
  for (let position = 1; position <= pdf.numPages; position++) {
    const { text, numberBands } = await readText(pdf, position);
    const png = new Uint8Array(
      await renderPageAsImage(pdf, position, {
        canvasImport: () => import("@napi-rs/canvas"),
        scale: SCALE,
      }),
    );
    slides.push({
      position,
      // A PDF declares neither slide titles, presenter notes nor hidden pages
      title: "",
      text,
      notes: "",
      hidden: false,
      fingerprint: await fingerprintOf(text, png, numberBands),
    });
    images.push(png);
  }
  return { slides, images };
}

type UnreadablePdf = {
  ok: false;
  error: { code: "unreadable-pdf"; message: string };
};

async function withPdf<T>(
  bytes: Uint8Array,
  read: (pdf: Pdf) => Promise<T>,
): Promise<{ ok: true; value: T } | UnreadablePdf> {
  try {
    // PDF.js takes ownership of the bytes it reads, hence the copy
    const pdf = await getDocumentProxy(new Uint8Array(bytes), { verbosity: 0 });
    try {
      if (pdf.numPages === 0) throw new Error("no page");
      return { ok: true, value: await read(pdf) };
    } finally {
      await pdf.loadingTask.destroy();
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: { code: "unreadable-pdf", message } };
  }
}

/** Reads the pages of a `.pdf`: text, PNG image and fingerprint of each. */
export function readPdf(bytes: Uint8Array): Promise<PdfReadResult> {
  return withPdf(bytes, readPages);
}

/** Reads the text of a `.pdf` alone, as for the student's notes. */
export function readPdfText(bytes: Uint8Array) {
  return withPdf(bytes, async (pdf) => {
    const pages: string[] = [];
    for (let position = 1; position <= pdf.numPages; position++) {
      pages.push((await readText(pdf, position)).text);
    }
    return pages.join("\n");
  });
}
