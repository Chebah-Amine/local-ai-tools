import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  type GenerateContext,
  generate,
} from "../../src/generation/generate.ts";
import {
  type Answer,
  fakeClaude,
  fakeCodeVersion,
  testConfig,
} from "../fixtures/claude.ts";
import { fakeDiagramRenderer } from "../fixtures/diagram-renderer.ts";
import { buildPptx, fakeRenderer } from "../fixtures/pptx.ts";

let root: string;
let context: GenerateContext;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "revisio-fingerprints-"));
  context = {
    coursesDir: join(root, "cours"),
    workDir: join(root, "work"),
    contentDir: join(root, "content"),
    claude: fakeClaude(),
    config: testConfig,
    renderer: fakeRenderer,
    diagramRenderer: fakeDiagramRenderer(),
    codeVersion: fakeCodeVersion,
    notifier: { notify: async () => ({ ok: true }) },
    log: () => {},
    logError: () => {},
  };
  const folder = join(context.coursesDir, "Mon cours");
  await mkdir(join(folder, "notes"), { recursive: true });
  await writeFile(
    join(folder, "Livre 1.pptx"),
    buildPptx([
      { title: "Diapo 1", body: ["Texte 1"] },
      { title: "Diapo 2", body: ["Texte 2"] },
    ]),
  );
  await writeFile(join(folder, "notes", "perso.md"), "Note de l'étudiant");
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

/** One sourced element, so that diagrams can be drawn from the sheet. */
const sheet: Answer = {
  value: {
    sections: [
      {
        title: "Section",
        elements: [
          {
            nature: "course",
            block: { kind: "paragraph", text: "Un stock" },
            sources: [{ location: "slide", slide: 2, quote: "Texte 2" }],
          },
        ],
      },
    ],
  },
};
const split: Answer = {
  value: { chapters: [{ document: 1, firstSlide: 1, title: "Un" }] },
};

const fingerprint = async (support: string) => {
  const path = join(
    context.contentDir,
    "mon-cours",
    "un",
    `${support}.status.json`,
  );
  return JSON.parse(await readFile(path, "utf8")).fingerprint;
};

describe("fingerprints (E03-REQ-06)", () => {
  it("keeps those of ready sheets, diagrams, quizzes and cards, without a call", async () => {
    context.claude = fakeClaude(split, sheet, { value: { defects: [] } });
    expect(await generate(["mon-cours"], context)).toBe(0);

    // Frozen: a change would pay again for every support already generated
    expect(await fingerprint("notes")).toBe(
      "1614c61f2c28f292ed30209a0ed90d4faba0a081829abb12d8b372d5b7add00e",
    );
    expect(await fingerprint("diagrams")).toBe(
      "36145a82b50388e12dcc429d183b8802a5b7c8fad4a7b9607f42bf760e594a1f",
    );
    expect(await fingerprint("quiz")).toBe(
      "2e4e69d302902a71cb8a619eea203d12c4506b1e040f72494fe5dc7c4e3e70af",
    );
    expect(await fingerprint("cards")).toBe(
      "a7400c758fd321914bf8c7329d72bd1c952d6b3befe6d5204c2d59e9e749bfa2",
    );

    const claude = fakeClaude();
    context.claude = claude;
    expect(await generate(["mon-cours"], context)).toBe(0);
    expect(claude.requests).toEqual([]);
  });
});
