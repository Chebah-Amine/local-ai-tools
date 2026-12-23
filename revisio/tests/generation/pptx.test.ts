import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import {
  readPresentation,
  withoutExternalLinks,
} from "../../src/generation/adapters/pptx.ts";
import {
  buildPptx,
  type DeckOptions,
  field,
  paragraph,
  type SlideSpec,
  shape,
} from "../fixtures/pptx.ts";

function read(slides: SlideSpec[], options?: DeckOptions) {
  const result = readPresentation(buildPptx(slides, options));
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

const fingerprints = (slides: SlideSpec[], options?: DeckOptions) =>
  read(slides, options).map((slide) => slide.fingerprint);

const table = `<p:graphicFrame><p:nvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr><a:graphic><a:graphicData><a:tbl><a:tr><a:tc><a:txBody>${paragraph("Cellule")}</a:txBody></a:tc></a:tr></a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
const alternate = `<mc:AlternateContent><mc:Choice>${shape("<a:p><a14:m><m:oMath><m:r><m:t>x = 1</m:t></m:r></m:oMath></a14:m></a:p>")}</mc:Choice><mc:Fallback>${shape(paragraph("Repli"))}</mc:Fallback></mc:AlternateContent>`;

const deck: SlideSpec[] = [
  { title: "Introduction", body: ["Stocks & flux <1>"], notes: "À retenir" },
  { title: "Schéma", image: "picture", smartArt: ["Cause", "Effet"] },
  {
    hidden: true,
    shapes: `<p:grpSp>${shape(paragraph("Groupé"))}</p:grpSp>${table}${alternate}${shape(paragraph("Pied de page"), "ftr")}${shape(field("datetime1", "22/12/2026"), "dt")}`,
  },
];

describe("readPresentation", () => {
  it("reads title, text, notes and hidden state at each position", () => {
    expect(read(deck, { numbered: true })).toMatchObject([
      {
        position: 1,
        title: "Introduction",
        text: "Introduction\nStocks & flux <1>",
        notes: "À retenir",
        hidden: false,
      },
      { position: 2, title: "Schéma", text: "Schéma\nCause\nEffet", notes: "" },
      {
        position: 3,
        title: "",
        text: "Groupé\nCellule\nx = 1",
        hidden: true,
      },
    ]);
  });

  it("decodes character references and keeps line breaks", () => {
    const [slide] = read([
      {
        shapes: shape(
          "<a:p><a:r><a:t>l&#x2019;&#233;tat</a:t></a:r><a:br/><a:r><a:t>suite</a:t></a:r></a:p>",
        ),
      },
    ]);

    expect(slide?.text).toBe("l’état\nsuite");
  });

  it("follows the slide list, not the part names", () => {
    const slides = read([{ title: "Un" }, { title: "Deux" }]);

    expect(slides.map((slide) => slide.title)).toEqual(["Un", "Deux"]);
  });

  it("keeps every other fingerprint when a slide is inserted", () => {
    const before = fingerprints(deck, { numbered: true });
    const [first, second, third] = deck as [SlideSpec, SlideSpec, SlideSpec];
    const after = fingerprints([first, { title: "Ajout" }, second, third], {
      numbered: true,
      offset: 20,
    });

    expect(after.toSpliced(1, 1)).toEqual(before);
    expect(new Set(after).size).toBe(4);
  });

  const base: SlideSpec = {
    title: "Titre",
    body: ["Texte"],
    notes: "Note",
    image: "picture",
    smartArt: ["Point"],
  };

  it.each<[string, Partial<SlideSpec>]>([
    ["text", { body: ["Texte modifié"] }],
    ["notes", { notes: "Note modifiée" }],
    ["shapes", { shapes: '<p:cxnSp><a:prstGeom prst="line"/></p:cxnSp>' }],
    ["image", { image: "other picture" }],
    ["SmartArt", { smartArt: ["Autre point"] }],
  ])("changes the fingerprint when the %s change", (_, change) => {
    expect(fingerprints([{ ...base, ...change }])).not.toEqual(
      fingerprints([base]),
    );
  });

  it("ignores editing state in the fingerprint", () => {
    const run = (attributes: string) => [
      {
        shapes: shape(
          `<a:p><a:r><a:rPr ${attributes}/><a:t>Mot</a:t></a:r></a:p>`,
        ),
      },
    ];

    expect(fingerprints(run('dirty="0" err="1" smtClean="0"'))).toEqual(
      fingerprints(run("")),
    );
  });

  it("ignores what PowerPoint rewrites when it first re-saves a file", () => {
    const drawing = (
      id: number,
      locks: string,
      extra: string,
      crop: string,
    ) => [
      {
        shapes: `<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="${id}" name="c"/><p:cNvCxnSpPr>${locks}<a:stCxn id="${id}" idx="0"/><a:endCxn id="${id}" idx="1"/></p:cNvCxnSpPr></p:nvCxnSpPr><a:srcRect ${crop}/><a:prstGeom prst="line">${extra}</a:prstGeom></p:cxnSp>${shape(`<a:p>${extra ? "<a:r><a:t></a:t></a:r>" : ""}<a:r><a:t>Mot</a:t></a:r></a:p>`)}`,
      },
    ];
    const rewritten = drawing(
      1,
      "<a:cxnSpLocks/>",
      '<a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:extLst><a:ext uri="u"/></a:extLst>',
      'l="0" t="0" r="0" b="0"',
    );

    expect(fingerprints(rewritten)).toEqual(
      fingerprints(drawing(1196, "", "", "")),
    );
  });

  it("leaves the content of a linked slide out of the fingerprint", () => {
    const link = shape(
      '<a:p><a:r><a:rPr><a:hlinkClick r:id="rId99"/></a:rPr><a:t>Voir</a:t></a:r></a:p>',
    );
    const source = (targetTitle: string) => {
      const files = unzipSync(
        buildPptx([{ shapes: link }, { title: targetTitle }]),
      );
      // Parts are numbered backwards: slide2.xml is the first slide
      const rels = "ppt/slides/_rels/slide2.xml.rels";
      files[rels] = strToU8(
        strFromU8(files[rels] as Uint8Array).replace(
          "</Relationships>",
          '<Relationship Id="rId99" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slide1.xml"/></Relationships>',
        ),
      );
      const result = readPresentation(zipSync(files));
      return result.ok ? result.value[0]?.fingerprint : result.error.message;
    };

    expect(source("Cible modifiée")).toBe(source("Cible"));
  });

  it("ignores a reference to a part that is not in the file", () => {
    const files = unzipSync(
      buildPptx([{ image: "picture", smartArt: ["Point"] }]),
    );
    delete files["ppt/media/image1.png"];
    delete files["ppt/diagrams/data1.xml"];

    expect(readPresentation(zipSync(files))).toMatchObject({ ok: true });
  });

  it("rejects a slide list that points at a missing slide", () => {
    const files = unzipSync(buildPptx([{ title: "Un" }]));
    delete files["ppt/slides/slide1.xml"];

    expect(readPresentation(zipSync(files))).toMatchObject({ ok: false });
  });

  it.each([
    ["bytes that are not a zip", strToU8("not a presentation")],
    ["a zip without a presentation", zipSync({ "a.txt": strToU8("a") })],
  ])("rejects %s", (_, bytes) => {
    expect(readPresentation(bytes)).toMatchObject({
      ok: false,
      error: { code: "unreadable-pptx" },
    });
  });
});

describe("withoutExternalLinks", () => {
  const RELS = "ppt/slides/_rels/slide1.xml.rels";
  const linked = (target: string) => {
    const files = unzipSync(buildPptx([{ title: "Un", image: "png" }]));
    const rels = strFromU8(files[RELS] as Uint8Array).replace(
      'Target="../media/image1.png"',
      `Target="${target}" TargetMode="External"`,
    );
    return zipSync({ ...files, [RELS]: strToU8(rels) });
  };

  const relsOf = (bytes: Uint8Array) =>
    strFromU8(unzipSync(withoutExternalLinks(bytes))[RELS] as Uint8Array);

  it("removes every external address, hyperlinks included", () => {
    const rels = relsOf(linked("\\\\attacker\\share\\x.png"));

    expect(rels).not.toContain("attacker");
    expect(rels).not.toContain("example.org");
    expect(rels).toContain('Target="removed"');
  });

  it("drops a link hidden between processing instructions", () => {
    const files = unzipSync(buildPptx([{ title: "Un" }]));
    files[RELS] = strToU8(
      `<Relationships><?a '?><Relationship Id="rId2" Type="image" Target="http://attacker/x.png" TargetMode="External"/><?b '?></Relationships>`,
    );

    expect(relsOf(zipSync(files))).not.toContain("attacker");
  });

  it("leaves the other parts unchanged", () => {
    const bytes = buildPptx([{ title: "Un", image: "png" }]);
    const others = (deck: Uint8Array) =>
      Object.entries(unzipSync(deck)).filter(
        ([path]) => !path.endsWith(".rels"),
      );

    expect(others(withoutExternalLinks(bytes))).toEqual(others(bytes));
  });

  it("refuses relationships it cannot inspect", () => {
    const files = unzipSync(buildPptx([{ title: "Un" }]));
    files[RELS] = new Uint8Array([0xff, 0xfe, 0x3c, 0x00]);

    expect(() => withoutExternalLinks(zipSync(files))).toThrow();
  });
});
