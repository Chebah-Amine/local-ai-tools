export type PageSpec = {
  lines?: string[];
  /** Printed number, at the bottom of the page unless `numberAtTop` */
  number?: string;
  numberAtTop?: boolean;
  /** Text placed freely, from the bottom left corner of the page */
  texts?: { x: number; y: number; text: string; bold?: boolean }[];
  /** Width of a filled rectangle drawn in the middle of the page */
  rectangle?: number;
};

const WIDTH = 600;
const HEIGHT = 400;

const textAt = (x: number, y: number, text: string, bold = false) =>
  `BT /F${bold ? 2 : 1} 14 Tf ${x} ${y} Td (${text.replace(/[\\()]/g, "\\$&")}) Tj ET\n`;

function content(page: PageSpec) {
  const { lines = [], number, numberAtTop, texts = [], rectangle } = page;
  let stream = lines
    .map((line, index) => textAt(50, 320 - 24 * index, line))
    .join("");
  for (const { x, y, text, bold } of texts) stream += textAt(x, y, text, bold);
  if (rectangle !== undefined) stream += `50 100 ${rectangle} 60 re f\n`;
  if (number !== undefined) {
    stream += textAt(520, numberAtTop ? HEIGHT - 24 : 16, number);
  }
  return stream;
}

/** Builds a PDF in memory, one page per entry. */
export function buildPdf(pages: PageSpec[]): Uint8Array {
  const pageId = (index: number) => 5 + 2 * index;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${pageId(i)} 0 R`).join(" ")}] >>`,
    ...["Helvetica", "Helvetica-Bold"].map(
      (font) =>
        `<< /Type /Font /Subtype /Type1 /BaseFont /${font} /Encoding /WinAnsiEncoding >>`,
    ),
    ...pages.flatMap((page, index) => {
      const stream = content(page);
      return [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${WIDTH} ${HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageId(index) + 1} 0 R >>`,
        `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
      ];
    }),
  ];

  // Latin-1 keeps one byte per character, so lengths and offsets are exact
  let pdf = "%PDF-1.7\n";
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = pdf.length;
  const size = objects.length + 1;
  pdf += `xref\n0 ${size}\n0000000000 65535 f \n`;
  pdf += offsets
    .map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`)
    .join("");
  pdf += `trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}
