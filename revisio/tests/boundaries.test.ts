import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const config = fileURLToPath(new URL("../biome.json", import.meta.url));
const biome = fileURLToPath(
  new URL("../node_modules/@biomejs/biome/bin/biome", import.meta.url),
);

let sandbox: string;

beforeEach(() => {
  sandbox = mkdtempSync(join(tmpdir(), "revisio-boundaries-"));
  copyFileSync(config, join(sandbox, "biome.json"));
});

afterEach(() => {
  rmSync(sandbox, { recursive: true, force: true });
});

// Lints an import placed in the given module, with the project's Biome rules.
function lintImport(from: string, to: string) {
  mkdirSync(join(sandbox, "src", from), { recursive: true });
  writeFileSync(
    join(sandbox, "src", from, "probe.ts"),
    `import { value } from "../${to}/value.ts";\n\nexport const probe = value;\n`,
  );
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [biome, "lint"],
    { cwd: sandbox, encoding: "utf8" },
  );

  return { status, output: `${stdout}${stderr}` };
}

describe("module boundaries", () => {
  it.each([
    ["ui", "server"],
    ["ui", "generation"],
    ["server", "ui"],
    ["server", "generation"],
    ["generation", "ui"],
    ["generation", "server"],
    ["format", "ui"],
    ["format", "server"],
    ["format", "generation"],
  ])("rejects an import from src/%s to src/%s", (from, to) => {
    const { status, output } = lintImport(from, to);

    expect(status).not.toBe(0);
    expect(output).toContain("noRestrictedImports");
  });

  it.each(["ui", "server", "generation"])(
    "allows an import from src/%s to src/format",
    (from) => {
      const { status, output } = lintImport(from, "format");

      expect(status, output).toBe(0);
    },
  );
});
