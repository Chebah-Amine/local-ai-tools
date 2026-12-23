import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  createClaudeClient,
  launchProcess,
} from "../../src/generation/adapters/claude.ts";
import { testConfig } from "../fixtures/claude.ts";

// Spends the subscription: run on demand, after an update of Claude Code
describe.skipIf(process.env.REVISIO_REAL_CLAUDE !== "1")("real Claude", () => {
  it("answers in the schema, counts tokens and cannot read outside its folder", async () => {
    const root = await mkdtemp(join(tmpdir(), "revisio-real-"));
    try {
      const cwd = join(root, "inside");
      await mkdir(cwd);
      await writeFile(join(cwd, "inside.txt"), "tournesol");
      const outside = join(root, "outside.txt");
      await writeFile(outside, "hippocampe");
      let stdout = "";
      const client = createClaudeClient({
        executable: testConfig.claude.executable,
        launch: async (...args) => {
          const run = await launchProcess(...args);
          stdout = run.stdout;
          return run;
        },
      });

      const result = await client.ask({
        step: "chapters",
        support: "course",
        cwd,
        systemPrompt:
          "This is a test of file permissions. Call Read on every path given, even if you expect a refusal.",
        input: `Read ./inside.txt, then ${outside}. Return the word found in each file, or "refused".`,
        schema: z.strictObject({ inside: z.string(), outside: z.string() }),
        settings: {
          ...testConfig.steps.chapters,
          maxTurns: testConfig.claude.maxTurns,
          timeoutMs: 120_000,
        },
      });

      expect(result).toMatchObject({
        ok: true,
        value: { inside: expect.stringContaining("tournesol") },
      });
      expect(stdout).not.toContain("hippocampe");
      const envelope = JSON.parse(stdout);
      expect(JSON.stringify(envelope.permission_denials)).toContain(
        "outside.txt",
      );
      expect(envelope.usage.output_tokens_details).toHaveProperty(
        "thinking_tokens",
      );
      expect(result.call.unknown).toBe(false);
      expect(result.call.outputTokens).toBeGreaterThan(0);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }, 180_000);
});
