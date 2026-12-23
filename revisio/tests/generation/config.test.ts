import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/generation/config.ts";

describe("loadConfig", () => {
  it("accepts a byte order mark", async () => {
    const folder = await mkdtemp(join(tmpdir(), "revisio-config-"));
    try {
      const content = await readFile(
        new URL("../../revisio.config.json", import.meta.url),
        "utf8",
      );
      const path = join(folder, "revisio.config.json");
      await writeFile(path, `\uFEFF${content}`);

      expect(await loadConfig(path)).toMatchObject({
        maxRepairs: 2,
        concurrency: 2,
      });
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  });
});
