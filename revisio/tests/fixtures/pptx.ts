import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { strToU8, unzipSync, zipSync } from "fflate";
import type { SlideRenderer } from "../../src/generation/ports.ts";

export type SlideSpec = {
  title?: string;
  body?: string[];
  notes?: string;
  hidden?: boolean;
  image?: string;
  smartArt?: string[];
  /** Extra shapes, as raw XML */
  shapes?: string;
};

export type DeckOptions = {
  /** Shifts part numbers and `rId`s, as PowerPoint does when it renumbers */
  offset?: number;
  /** Writes the slide number field with the position, as PowerPoint does */
  numbered?: boolean;
};

const REL =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

const escapeXml = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

export const paragraph = (text: string) =>
  `<a:p><a:r><a:rPr lang="fr-FR" dirty="0"/><a:t>${escapeXml(text)}</a:t></a:r></a:p>`;

export function shape(content: string, placeholder?: string): string {
  const type = placeholder ? `<p:ph type="${placeholder}"/>` : "";
  return `<p:sp><p:nvSpPr><p:cNvPr id="2" name="s"/><p:cNvSpPr/><p:nvPr>${type}</p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/>${content}</p:txBody></p:sp>`;
}

export const field = (type: string, value: string) =>
  `<a:p><a:fld id="{1}" type="${type}"><a:t>${value}</a:t></a:fld></a:p>`;

const relationships = (items: [string, string, string, boolean?][]) =>
  `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items
    .map(
      ([id, type, target, external]) =>
        `<Relationship Id="${id}" Type="${REL}/${type}" Target="${target}"${external ? ' TargetMode="External"' : ""}/>`,
    )
    .join("")}</Relationships>`;

export function buildPptx(
  slides: SlideSpec[],
  { offset = 0, numbered = false }: DeckOptions = {},
): Uint8Array {
  const files: Record<string, string> = {};
  const list: [string, string, string][] = [];

  slides.forEach((slide, index) => {
    // Part numbers run backwards: only sldIdLst gives the order
    const part = offset + slides.length - index;
    const rId = (n: number) => `rId${offset + n}`;
    const links: [string, string, string, boolean?][] = [];
    let shapes = "";
    if (slide.title !== undefined) {
      shapes += shape(paragraph(slide.title), "title");
    }
    if (slide.body) {
      shapes += shape(slide.body.map(paragraph).join(""), "body");
    }
    if (numbered) {
      shapes += shape(field("slidenum", String(index + 1)), "sldNum");
      shapes += shape(field("slidenum", String(index + 1)));
    }
    if (slide.image !== undefined) {
      files[`ppt/media/image${part}.png`] = slide.image;
      links.push([rId(1), "image", `../media/image${part}.png`]);
      links.push([rId(2), "hyperlink", `https://example.org/${part}`, true]);
      shapes += `<p:pic><p:nvPicPr><p:cNvPr id="3" name="i"><a:hlinkClick r:id="${rId(2)}"/></p:cNvPr><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${rId(1)}"/></p:blipFill><p:spPr/></p:pic>`;
    }
    if (slide.smartArt) {
      files[`ppt/diagrams/data${part}.xml`] =
        `<dgm:dataModel><dgm:ptLst>${slide.smartArt
          .map((text) => `<dgm:pt><dgm:t>${paragraph(text)}</dgm:t></dgm:pt>`)
          .join(
            "",
          )}</dgm:ptLst><dgm:extLst><a:ext><dsp:dataModelExt relId="${rId(9)}"/></a:ext></dgm:extLst></dgm:dataModel>`;
      links.push([rId(3), "diagramData", `../diagrams/data${part}.xml`]);
      shapes += `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="4" name="d"/><p:nvPr/></p:nvGraphicFramePr><a:graphic><a:graphicData><dgm:relIds r:dm="${rId(3)}"/></a:graphicData></a:graphic></p:graphicFrame>`;
    }
    shapes += slide.shapes ?? "";
    if (slide.notes !== undefined) {
      files[`ppt/notesSlides/notesSlide${part}.xml`] =
        `<p:notes><p:cSld><p:spTree>${shape(field("slidenum", String(index + 1)), "sldNum")}${shape(paragraph(slide.notes), "body")}</p:spTree></p:cSld></p:notes>`;
      links.push([
        rId(4),
        "notesSlide",
        `../notesSlides/notesSlide${part}.xml`,
      ]);
    }
    files[`ppt/slides/slide${part}.xml`] =
      `<?xml version="1.0"?>\n<p:sld xmlns:r="${REL}"${slide.hidden ? ' show="0"' : ""}><p:cSld>\n  <p:spTree>${shapes}</p:spTree></p:cSld></p:sld>`;
    files[`ppt/slides/_rels/slide${part}.xml.rels`] = relationships(links);
    list.push([`rId${offset + index + 1}`, "slide", `slides/slide${part}.xml`]);
  });

  files["_rels/.rels"] = relationships([
    ["rId1", "officeDocument", "ppt/presentation.xml"],
  ]);
  files["ppt/presentation.xml"] = `<p:presentation><p:sldIdLst>${list
    .map(([id], index) => `<p:sldId id="${256 + index}" r:id="${id}"/>`)
    .join("")}</p:sldIdLst></p:presentation>`;
  files["ppt/_rels/presentation.xml.rels"] = relationships(list);

  return zipSync(
    Object.fromEntries(
      Object.entries(files).map(([path, xml]) => [path, strToU8(xml)]),
    ),
  );
}

/** Writes one placeholder image per slide of the presentation. */
export const fakeRenderer: SlideRenderer = {
  async render(pptxPath, outputDir) {
    const count = Object.keys(unzipSync(await readFile(pptxPath))).filter(
      (path) => /^ppt\/slides\/slide\d+\.xml$/.test(path),
    ).length;
    const images: string[] = [];
    for (let position = 1; position <= count; position++) {
      const image = join(outputDir, `${position}.png`);
      await writeFile(image, `image ${position}`);
      images.push(image);
    }
    return { ok: true, value: images };
  },
};
