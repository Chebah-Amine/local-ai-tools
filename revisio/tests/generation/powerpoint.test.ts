import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { powerPointRenderer } from "../../src/generation/adapters/powerpoint.ts";
import { generate } from "../../src/generation/generate.ts";
import { fakeClaude, fakeCodeVersion, testConfig } from "../fixtures/claude.ts";
import { fakeDiagramRenderer } from "../fixtures/diagram-renderer.ts";

// Passes through, so that the export below still runs for real
vi.mock("node:child_process", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:child_process")>();
  return { ...actual, execFile: vi.fn(actual.execFile) };
});

const coursesDir = fileURLToPath(new URL("../../cours", import.meta.url));
const courseDir = join(coursesDir, "dynamique des systemes");
const available = process.platform === "win32" && existsSync(courseDir);

async function hashFiles() {
  const names = (await readdir(courseDir)).sort();
  return Promise.all(
    names.map(async (name) => [
      name,
      createHash("sha256")
        .update(await readFile(join(courseDir, name)))
        .digest("hex"),
    ]),
  );
}

describe("powerPointRenderer outside Windows", () => {
  it("reports PowerPoint as absent", async () => {
    const platform = Object.getOwnPropertyDescriptor(process, "platform");
    Object.defineProperty(process, "platform", { value: "linux" });
    try {
      expect(
        await powerPointRenderer.render("deck.pptx", "images"),
      ).toMatchObject({ ok: false, error: { code: "powerpoint-absent" } });
    } finally {
      Object.defineProperty(process, "platform", platform ?? {});
    }
  });
});

describe("powerPointRenderer on a failing script", () => {
  it.each([
    [3, "powerpoint-absent"],
    [1, "render-failed"],
  ])("maps exit code %i to %s (E01-REQ-05)", async (exit, code) => {
    const platform = Object.getOwnPropertyDescriptor(process, "platform");
    Object.defineProperty(process, "platform", { value: "win32" });
    vi.mocked(execFile).mockImplementationOnce(((...args: unknown[]) => {
      const done = args.at(-1) as (...result: unknown[]) => void;
      done(Object.assign(new Error("failed"), { code: exit }), "", "boom");
    }) as unknown as typeof execFile);
    try {
      expect(
        await powerPointRenderer.render("deck.pptx", "images"),
      ).toMatchObject({ ok: false, error: { code, message: "boom" } });
    } finally {
      Object.defineProperty(process, "platform", platform ?? {});
    }
  });
});

describe.skipIf(!available)(
  "PowerPoint export of the local test course",
  () => {
    it("prepares one PNG per slide without touching cours/", async () => {
      const workDir = await mkdtemp(join(tmpdir(), "revisio-powerpoint-"));
      const errors: string[] = [];
      try {
        const before = await hashFiles();

        const code = await generate(["dynamique-des-systemes"], {
          coursesDir,
          workDir,
          contentDir: join(workDir, "content"),
          claude: fakeClaude(),
          config: testConfig,
          renderer: powerPointRenderer,
          diagramRenderer: fakeDiagramRenderer(),
          codeVersion: fakeCodeVersion,
          notifier: { notify: async () => ({ ok: true }) },
          log: () => {},
          logError: (message) => errors.push(message),
        });

        expect(errors).toEqual([]);
        expect(code).toBe(0);
        const output = join(workDir, "dynamique-des-systemes");
        const { documents } = JSON.parse(
          await readFile(join(output, "slides.json"), "utf8"),
        );
        const slides: { image: string }[] = documents.flatMap(
          (document: { slides: unknown[] }) => document.slides,
        );
        expect(slides).toHaveLength(122);
        for (const { image } of slides) {
          const bytes = await readFile(join(output, image));
          expect(bytes.subarray(1, 4).toString()).toBe("PNG");
        }
        expect(await hashFiles()).toEqual(before);
      } finally {
        await rm(workDir, { recursive: true, force: true });
      }
    }, 300_000);
  },
);
