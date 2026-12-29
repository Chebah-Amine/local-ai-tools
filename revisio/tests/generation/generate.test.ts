import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  type GenerateContext,
  generate,
  summarizeFailures,
} from "../../src/generation/generate.ts";
import type { Notifier, SlideRenderer } from "../../src/generation/ports.ts";
import { slugify } from "../../src/generation/slug.ts";
import { fakeClaude, fakeCodeVersion, testConfig } from "../fixtures/claude.ts";
import { fakeDiagramRenderer } from "../fixtures/diagram-renderer.ts";
import { buildPdf } from "../fixtures/pdf.ts";
import { buildPptx, fakeRenderer } from "../fixtures/pptx.ts";

let root: string;
let errors: string[];
let sent: [title: string, text: string][];
let context: GenerateContext;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "revisio-"));
  errors = [];
  sent = [];
  context = {
    coursesDir: join(root, "cours"),
    workDir: join(root, "work"),
    contentDir: join(root, "content"),
    claude: fakeClaude(),
    config: testConfig,
    renderer: fakeRenderer,
    diagramRenderer: fakeDiagramRenderer(),
    codeVersion: fakeCodeVersion,
    notifier: {
      notify: async (title, text) => {
        sent.push([title, text]);
        return { ok: true };
      },
    },
    log: () => {},
    logError: (message) => errors.push(message),
  };
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

async function addCourse(name: string, files: Record<string, Uint8Array>) {
  const folder = join(context.coursesDir, name);
  await mkdir(folder, { recursive: true });
  for (const [file, bytes] of Object.entries(files)) {
    await writeFile(join(folder, file), bytes);
  }
}

const deck = buildPptx([
  { title: "Un", body: ["Texte"], notes: "Note" },
  { title: "Deux", hidden: true },
]);

async function snapshot(folder: string) {
  const entries = await readdir(folder, {
    recursive: true,
    withFileTypes: true,
  });
  return Promise.all(
    entries
      .map((entry) => ({ entry, path: join(entry.parentPath, entry.name) }))
      .sort((a, b) => a.path.localeCompare(b.path))
      .map(async ({ entry, path }) => [
        path,
        entry.isFile() ? (await readFile(path)).toString("base64") : "folder",
      ]),
  );
}

const readOutput = async () =>
  JSON.parse(
    await readFile(join(context.workDir, "mon-cours", "slides.json"), "utf8"),
  );

const summary = (course: string) =>
  `Revisio : échec pour « ${course} ». Exécution interrompue, supports échoués : 0.`;

/** One notification, with the summary that ends the terminal output. */
function expectOneNotification(course = "mon-cours") {
  expect(sent).toEqual([["Revisio", summary(course)]]);
  expect(errors).toHaveLength(2);
  expect(errors[1]).toBe(summary(course));
}

const failing = (code: "powerpoint-absent" | "render-failed") => ({
  render: async () => ({
    ok: false as const,
    error: { code, message: "boom" },
  }),
});

describe("generate", () => {
  it("writes every slide with its image and leaves cours/ untouched", async () => {
    await addCourse("Mon Côurs", { "Livre 1.pptx": deck });
    const before = await snapshot(context.coursesDir);

    expect(await generate(["mon-cours"], context)).toBe(0);

    const { documents } = await readOutput();
    expect(documents).toMatchObject([
      {
        file: "Livre 1.pptx",
        slides: [
          {
            position: 1,
            title: "Un",
            text: "Un\nTexte",
            notes: "Note",
            hidden: false,
            fingerprint: expect.stringMatching(/^[0-9a-f]{64}$/),
            image: "document-1/1.png",
          },
          { position: 2, hidden: true, image: "document-1/2.png" },
        ],
      },
    ]);
    const output = join(context.workDir, "mon-cours");
    expect(await readFile(join(output, "document-1/2.png"), "utf8")).toBe(
      "image 2",
    );
    expect((await readdir(output)).sort()).toEqual([
      "chapters",
      "document-1",
      "slides.json",
    ]);
    expect(await readdir(context.workDir)).toEqual(["mon-cours"]);
    expect(await snapshot(context.coursesDir)).toEqual(before);
    expect(errors).toEqual([]);
    expect(sent).toEqual([]);
  });

  it("orders documents naturally and ignores lock files", async () => {
    await addCourse("mon cours", {
      "Livre 10.pptx": deck,
      "Livre 2.pptx": deck,
      "~$Livre 2.pptx": new Uint8Array([1]),
      "plan.txt": new Uint8Array([1]),
    });

    expect(await generate(["Mon cours"], context)).toBe(0);

    const { documents } = await readOutput();
    expect(documents.map((item: { file: string }) => item.file)).toEqual([
      "Livre 2.pptx",
      "Livre 10.pptx",
    ]);
  });

  it("prepares the pages of a PDF without PowerPoint (E01-REQ-04)", async () => {
    const pdf = buildPdf(
      ["Un", "Deux", "Trois"].map((line) => ({ lines: [line] })),
    );
    await addCourse("mon cours", { "Livre 1.pdf": pdf });
    const before = await snapshot(context.coursesDir);
    const renderer = failing("powerpoint-absent");

    expect(await generate(["mon-cours"], { ...context, renderer })).toBe(0);

    const { documents } = await readOutput();
    expect(documents).toEqual([
      {
        file: "Livre 1.pdf",
        slides: ["Un", "Deux", "Trois"].map((text, index) => ({
          position: index + 1,
          title: "",
          text,
          notes: "",
          hidden: false,
          fingerprint: expect.stringMatching(/^[0-9a-f]{64}$/),
          image: `document-1/${index + 1}.png`,
        })),
      },
    ]);
    const images = join(context.workDir, "mon-cours", "document-1");
    expect((await readdir(images)).sort()).toEqual(["1.png", "2.png", "3.png"]);
    expect(await snapshot(context.coursesDir)).toEqual(before);
    expect(errors).toEqual([]);
  });

  it("orders .pptx and .pdf documents together", async () => {
    const pdf = buildPdf([{ lines: ["Texte"] }]);
    await addCourse("mon cours", {
      "Livre 10.pdf": pdf,
      "Livre 2.pptx": deck,
      "Livre 3.PDF": pdf,
    });

    expect(await generate(["mon-cours"], context)).toBe(0);

    const { documents } = await readOutput();
    expect(documents.map((item: { file: string }) => item.file)).toEqual([
      "Livre 2.pptx",
      "Livre 3.PDF",
      "Livre 10.pdf",
    ]);
  });

  it("replaces the previous preparation", async () => {
    await addCourse("mon cours", { "a.pptx": deck, "b.pptx": deck });
    await generate(["mon-cours"], context);
    await rm(join(context.coursesDir, "mon cours", "b.pptx"));
    // The split is frozen on two documents: only the preparation is under test
    await rm(context.contentDir, { recursive: true });

    expect(await generate(["mon-cours"], context)).toBe(0);

    expect((await readOutput()).documents).toHaveLength(1);
    expect(await readdir(join(context.workDir, "mon-cours"))).not.toContain(
      "document-2",
    );
    expect(await readdir(context.workDir)).toEqual(["mon-cours"]);
  });

  it("names the course files it leaves out", async () => {
    await addCourse("mon cours", {
      "a.pptx": deck,
      "ancien.ppt": new Uint8Array([1]),
    });
    const logs: string[] = [];

    await generate(["mon-cours", "--split-only"], {
      ...context,
      log: (message) => logs.push(message),
    });

    expect(logs).toContain(
      "Fichier ignoré, ni .pptx ni .pdf : « ancien.ppt ».",
    );
  });

  const shortRenderer: SlideRenderer = {
    render: async () => ({ ok: true, value: [] }),
  };

  it.each<[string, SlideRenderer, RegExp]>([
    ["PowerPoint is absent", failing("powerpoint-absent"), /en PDF/],
    ["the export fails", failing("render-failed"), /a\.pptx.*boom/],
    ["images are missing", shortRenderer, /a\.pptx.*0 images pour 2 diapos/],
  ])("keeps the previous preparation when %s", async (_, renderer, message) => {
    await addCourse("mon cours", { "a.pptx": deck });
    await generate(["mon-cours"], context);
    const before = await snapshot(context.workDir);

    expect(await generate(["mon-cours"], { ...context, renderer })).toBe(1);

    expect(errors[0]).toMatch(message);
    expectOneNotification();
    expect(await snapshot(context.workDir)).toEqual(before);
  });

  it.each(["b.pptx", "b.pdf"])(
    "names the corrupt %s and keeps the previous preparation",
    async (file) => {
      await addCourse("mon cours", { "a.pptx": deck });
      await generate(["mon-cours"], context);
      const before = await snapshot(context.workDir);
      await addCourse("mon cours", { [file]: new Uint8Array([1, 2, 3]) });

      expect(await generate(["mon-cours"], context)).toBe(1);

      expect(errors[0]).toContain(file);
      expectOneNotification();
      expect(await snapshot(context.workDir)).toEqual(before);
    },
  );

  it.each<[string, string[]]>([
    ["no argument", []],
    ["an unknown option", ["mon-cours", "--all"]],
    ["a second course", ["mon-cours", "autre"]],
    ["a missing value", ["mon-cours", "--chapter"]],
    ["an option as a value", ["mon-cours", "--chapter", "--force"]],
    ["an empty value", ["mon-cours", "--chapter="]],
    ["an unsupported support", ["mon-cours", "--support", "slides"]],
  ])("shows the usage without notifying on %s", async (_, args) => {
    await addCourse("vide", {});

    expect(await generate(args, context)).toBe(1);

    expect(errors).toEqual([
      "Usage : npm run generate -- <course-slug> [--chapter <id>] [--support notes|diagrams|quiz|cards] [--force] [--split-only] [--resplit]",
    ]);
    expect(sent).toEqual([]);
    expect(await readdir(root)).toEqual(["cours"]);
  });

  it.each<[string, string, RegExp]>([
    ["an unknown course", "absent", /Cours inconnu/],
    ["a course without document", "vide", /aucun fichier \.pptx ni \.pdf/],
  ])("fails without writing on %s (E01-REQ-12)", async (_, slug, message) => {
    await addCourse("vide", {});

    expect(await generate([slug], context)).toBe(1);

    expect(errors[0]).toMatch(message);
    expectOneNotification(slug);
    expect(await readdir(root)).toEqual(["cours"]);
  });

  it("notifies once on an unexpected error (E01-REQ-12)", async () => {
    await addCourse("mon cours", { "a.pptx": deck });
    const renderer: SlideRenderer = {
      render: async () => {
        throw new Error("crash");
      },
    };

    expect(await generate(["mon-cours"], { ...context, renderer })).toBe(1);

    expect(errors[0]).toBe("Échec inattendu : Error: crash");
    expectOneNotification();
  });

  it.each<[string, Notifier["notify"]]>([
    [
      "returns an error",
      async () => ({
        ok: false,
        error: { code: "notify-failed", message: "panne" },
      }),
    ],
    [
      "throws",
      async () => {
        throw "panne";
      },
    ],
  ])("reports a notifier that %s after the summary", async (_, notify) => {
    const notifier = { notify };

    expect(await generate(["absent"], { ...context, notifier })).toBe(1);

    expect(errors.slice(1)).toEqual([
      summary("absent"),
      "La notification Windows n'a pas pu être envoyée : panne",
    ]);
  });

  it("names both folders that give the same slug", async () => {
    await addCourse("Mon cours", { "a.pptx": deck });
    await addCourse("mon-cours", { "a.pptx": deck });

    expect(await generate(["mon-cours"], context)).toBe(1);

    expect(errors[0]).toMatch(/« Mon cours ».*« mon-cours »/);
    expectOneNotification();
    expect(await readdir(root)).toEqual(["cours"]);
  });
});

describe("summarizeFailures", () => {
  it("names the course, the failed supports and the failed split", () => {
    expect(
      summarizeFailures({
        course: "mon-cours",
        failedSupports: 2,
        splitFailed: true,
        interrupted: true,
      }),
    ).toBe(
      "Revisio : échec pour « mon-cours ». Exécution interrompue, supports échoués : 2. Découpage échoué.",
    );
  });
});

describe("summarizeFailures of a finished run", () => {
  it("does not say the run was interrupted", () => {
    expect(
      summarizeFailures({
        course: "mon-cours",
        failedSupports: 1,
        splitFailed: false,
        interrupted: false,
      }),
    ).toBe("Revisio : échec pour « mon-cours ». Supports échoués : 1.");
  });
});

describe("slugify", () => {
  it.each([
    ["dynamique des systemes", "dynamique-des-systemes"],
    ["  Théorie de l'Œuvre (M2) ", "theorie-de-l-oeuvre-m2"],
  ])("turns %j into %s", (name, slug) => {
    expect(slugify(name)).toBe(slug);
  });
});
