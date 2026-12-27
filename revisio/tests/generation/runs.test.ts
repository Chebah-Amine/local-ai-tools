import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runsSchema } from "../../src/format/status.ts";
import { gitCodeVersion } from "../../src/generation/adapters/git.ts";
import {
  type GenerateContext,
  generate,
} from "../../src/generation/generate.ts";
import { type Answer, fakeClaude, testConfig } from "../fixtures/claude.ts";
import { fakeDiagramRenderer } from "../fixtures/diagram-renderer.ts";
import { buildPptx, fakeRenderer } from "../fixtures/pptx.ts";

let root: string;
let errors: string[];
let context: GenerateContext;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "revisio-runs-"));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

async function write(file: string, content: Uint8Array | string) {
  const path = join(root, file);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content);
}

const readRuns = async () =>
  runsSchema.parse(
    JSON.parse(
      await readFile(join(root, "content/mon-cours/runs.json"), "utf8"),
    ),
  ).runs;

/** Fingerprints given in order, one per reading. */
const versions = (...values: (string | null)[]) => ({
  fingerprint: async () => values.shift() ?? null,
});

const failure: Answer = {
  error: { code: "claude-failed", message: "boum" },
};

describe("runs of a generation (E01-REQ-27)", () => {
  beforeEach(async () => {
    errors = [];
    context = {
      coursesDir: join(root, "cours"),
      workDir: join(root, "work"),
      contentDir: join(root, "content"),
      claude: fakeClaude(),
      config: testConfig,
      renderer: fakeRenderer,
      diagramRenderer: fakeDiagramRenderer(),
      notifier: { notify: async () => ({ ok: true }) },
      codeVersion: versions("a", "b", "c", "d"),
      log: () => {},
      logError: (message) => errors.push(message),
    };
    await write("cours/Mon cours/a.pptx", buildPptx([{ title: "Un" }]));
  });

  it("notes the start and the end of each run", async () => {
    expect(await generate(["mon-cours"], context)).toBe(0);
    expect(await generate(["mon-cours"], context)).toBe(0);

    expect(await readRuns()).toEqual([
      { start: "a", end: "b" },
      { start: "c", end: "d" },
    ]);
  });

  it("has the start before the run ends", async () => {
    const fake = fakeClaude();
    let during: unknown;
    context.claude = {
      async ask(request) {
        if (request.step === "notes") during = await readRuns();
        return fake.ask(request);
      },
    };

    await generate(["mon-cours"], context);

    expect(during).toEqual([{ start: "a" }]);
  });

  it("cannot prove a course generated before runs were noted", async () => {
    await write("content/mon-cours/course.status.json", "{}");

    await generate(["mon-cours"], context);

    expect(await readRuns()).toEqual([
      { start: null, end: null },
      { start: "a", end: "b" },
    ]);
  });

  it("has the start while a later split runs", async () => {
    expect(await generate(["mon-cours"], context)).toBe(0);
    const fake = fakeClaude();
    let during: unknown;
    context.claude = {
      async ask(request) {
        if (request.step === "chapters") during = await readRuns();
        return fake.ask(request);
      },
    };

    await generate(["mon-cours", "--resplit", "--split-only"], context);

    expect(during).toEqual([{ start: "a", end: "b" }, { start: "c" }]);
  });

  it("notes a run whose split failed", async () => {
    context.claude = fakeClaude(failure);

    expect(await generate(["mon-cours"], context)).toBe(1);

    expect(await readRuns()).toEqual([{ start: "a", end: "b" }]);
  });

  it.each<[string, GenerateContext["codeVersion"]]>([
    ["cannot tell", versions()],
    [
      "throws",
      {
        fingerprint: async () => {
          throw new Error("git");
        },
      },
    ],
  ])("generates when the fingerprint %s", async (_, codeVersion) => {
    expect(await generate(["mon-cours"], { ...context, codeVersion })).toBe(0);

    expect(await readRuns()).toEqual([{ start: null, end: null }]);
    expect(errors).toEqual([]);
  });

  it("leaves an unreadable runs.json as is and says so once", async () => {
    await write("content/mon-cours/runs.json", "{");

    expect(await generate(["mon-cours"], context)).toBe(0);

    const path = join(root, "content/mon-cours/runs.json");
    expect(await readFile(path, "utf8")).toBe("{");
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("runs.json illisible");
  });

  it("writes nothing for a course without split status", async () => {
    await write("cours/Vide/.keep", "");

    expect(await generate(["vide"], context)).toBe(1);

    await expect(
      readFile(join(root, "content/vide/runs.json")),
    ).rejects.toThrow();
  });
});

describe("gitCodeVersion", () => {
  // The project is a folder of its repository, as revisio/ is
  const project = () => join(root, "projet");
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: root, stdio: "pipe" });
  const fingerprint = () => gitCodeVersion(project()).fingerprint();

  async function repository() {
    git("init");
    await write(".gitignore", "*.log\n");
    await write("projet/src/ui/App.tsx", "app\n");
    await write("projet/src/format/course.ts", "course\n");
    git("add", ".");
  }

  it("follows the files of src/ui and src/format, committed or not", async () => {
    await repository();
    const first = await fingerprint();
    expect(first).toMatch(/^[0-9a-f]{64}$/);

    await write("projet/src/generation/main.ts", "other\n");
    await write("projet/src/ui/debug.log", "ignored\n");
    expect(await fingerprint()).toBe(first);

    await write("projet/src/ui/App.tsx", "changed\n");
    const edited = await fingerprint();
    expect(edited).not.toBe(first);

    await write("projet/src/format/new file é.ts", "untracked\n");
    const added = await fingerprint();
    expect(added).not.toBe(edited);

    // Tracked, deleted and not staged
    await rm(join(project(), "src/format/course.ts"));
    const removed = await fingerprint();
    expect(removed).toMatch(/^[0-9a-f]{64}$/);
    expect(removed).not.toBe(added);
  });

  it("cannot tell outside a repository", async () => {
    await write("projet/src/ui/App.tsx", "app\n");

    expect(await fingerprint()).toBeNull();
  });
});
