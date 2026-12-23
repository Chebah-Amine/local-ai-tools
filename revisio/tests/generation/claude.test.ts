import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join, relative } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import {
  createClaudeClient,
  findClaude,
  type Launch,
  type LaunchOptions,
  type LaunchResult,
  launchProcess,
} from "../../src/generation/adapters/claude.ts";
import type { ClaudeRequest } from "../../src/generation/ports.ts";

const request: ClaudeRequest<{ answer: string }> = {
  step: "chapters",
  support: "course",
  cwd: "work",
  systemPrompt: "Consigne",
  input: "Entrée",
  schema: z.strictObject({ answer: z.string() }),
  settings: {
    model: "opus",
    effort: "medium",
    maxTurns: 20,
    timeoutMs: 60_000,
  },
};

const envelope = {
  type: "result",
  subtype: "success",
  is_error: false,
  structured_output: { answer: "oui" },
  usage: {
    input_tokens: 1,
    output_tokens: 2,
    cache_read_input_tokens: 3,
    cache_creation_input_tokens: 4,
    output_tokens_details: { thinking_tokens: 5 },
  },
};

/** Any existing file stands for the executable: the launcher is fake. */
const executable = process.execPath;

function fakeLaunch(result: Partial<LaunchResult>) {
  const runs: { file: string; args: string[]; options: LaunchOptions }[] = [];
  const launch: Launch = async (file, args, options) => {
    runs.push({ file, args, options });
    return { stdout: "", stderr: "", timedOut: false, ...result };
  };
  return { runs, launch };
}

const answer = (value: unknown) => ({ stdout: JSON.stringify(value) });

const counted = {
  outputTokens: 2,
  thinkingTokens: 5,
  inputTokens: 1,
  cacheReadTokens: 3,
  cacheCreationTokens: 4,
  unknown: false,
};
const uncounted = { outputTokens: 0, inputTokens: 0, unknown: true };

describe("claude adapter", () => {
  it("launches claude -p with the restricted options of AD-1", async () => {
    const { runs, launch } = fakeLaunch(answer(envelope));
    const client = createClaudeClient({ executable, launch });

    const result = await client.ask(request);

    expect(result).toMatchObject({
      ok: true,
      value: { answer: "oui" },
      call: {
        support: "course",
        step: "chapters",
        model: "opus",
        effort: "medium",
        ...counted,
      },
    });
    const [run] = runs;
    expect(run?.file).toBe(executable);
    expect(run?.options).toMatchObject({
      cwd: "work",
      input: "Entrée",
      timeoutMs: 60_000,
    });
    const schema = JSON.parse(run?.args[4] ?? "");
    expect(schema).not.toHaveProperty("$schema");
    expect(schema).toMatchObject({ required: ["answer"] });
    expect(run?.args.toSpliced(4, 1)).toEqual([
      "-p",
      "--output-format",
      "json",
      "--json-schema",
      "--tools",
      "Read",
      "--allowedTools",
      "Read(./**)",
      "--permission-mode",
      "dontAsk",
      "--setting-sources",
      "",
      "--strict-mcp-config",
      "--no-session-persistence",
      "--system-prompt",
      "Consigne",
      "--model",
      "opus",
      "--effort",
      "medium",
      "--max-turns",
      "20",
    ]);
  });

  it("launches a relative executable by its absolute path", async () => {
    const { runs, launch } = fakeLaunch(answer(envelope));
    const client = createClaudeClient({
      executable: relative(process.cwd(), executable),
      launch,
    });

    await client.ask(request);

    expect(runs[0]?.file).toBe(executable);
  });

  it("removes API keys and other providers from the environment (E01-REQ-11)", async () => {
    const { runs, launch } = fakeLaunch(answer(envelope));
    const env = {
      ANTHROPIC_API_KEY: "key",
      Anthropic_Auth_Token: "token",
      CLAUDE_CODE_USE_BEDROCK: "1",
      CLAUDE_CODE_USE_VERTEX: "1",
      ANTHROPIC_BASE_URL: "https://proxy.example",
      ANTHROPIC_CUSTOM_HEADERS: "x: y",
      HOME: "home",
    };

    await createClaudeClient({ executable, env, launch }).ask(request);

    expect(runs[0]?.options.env).toEqual({ HOME: "home" });
  });

  it.each<[string, Partial<LaunchResult>, string, RegExp, object]>([
    [
      "is_error",
      answer({ ...envelope, is_error: true, result: "quota atteint" }),
      "claude-unavailable",
      /quota atteint/,
      counted,
    ],
    [
      "a rate limit",
      answer({ ...envelope, is_error: true, api_error_status: 429 }),
      "claude-unavailable",
      /Claude a échoué/,
      counted,
    ],
    [
      "too many turns",
      answer({ ...envelope, is_error: true, subtype: "error_max_turns" }),
      "claude-failed",
      /error_max_turns/,
      counted,
    ],
    [
      "a malformed request",
      answer({ ...envelope, is_error: true, api_error_status: 400 }),
      "claude-failed",
      /Claude a échoué/,
      counted,
    ],
    [
      "a request too long",
      answer({ ...envelope, is_error: true, api_error_status: 413 }),
      "claude-failed",
      /Claude a échoué/,
      counted,
    ],
    [
      "a schema violation",
      answer({ ...envelope, structured_output: { answer: 3 } }),
      "invalid-output",
      /answer/,
      counted,
    ],
    ["a timeout", { timedOut: true }, "claude-timeout", /1 min/, uncounted],
    [
      "an unreadable output",
      { stdout: "oops", stderr: "unknown option" },
      "claude-unavailable",
      /unknown option/,
      uncounted,
    ],
  ])("reports %s", async (_, run, code, message, call) => {
    const { launch } = fakeLaunch(run);

    const result = await createClaudeClient({ executable, launch }).ask(
      request,
    );

    expect(result).toMatchObject({
      ok: false,
      error: { code, message: expect.stringMatching(message) },
      call,
    });
  });

  it("reports a launcher that throws, without throwing", async () => {
    const launch: Launch = async () => {
      throw new Error("spawn EPERM");
    };

    const result = await createClaudeClient({ executable, launch }).ask(
      request,
    );

    expect(result).toMatchObject({
      ok: false,
      error: { code: "claude-unavailable" },
      call: uncounted,
    });
  });

  it("reports an absent executable without launching", async () => {
    const { runs, launch } = fakeLaunch({});

    const result = await createClaudeClient({ env: {}, launch }).ask(request);

    expect(result).toMatchObject({
      ok: false,
      error: { code: "claude-not-found" },
      call: uncounted,
    });
    expect(runs).toEqual([]);
  });
});

describe("launchProcess", () => {
  const options = { cwd: tmpdir(), env: process.env, timeoutMs: 20_000 };

  it("writes the input on the standard input", async () => {
    const script = "process.stdin.pipe(process.stdout)";

    const run = await launchProcess(process.execPath, ["-e", script], {
      ...options,
      input: "é".repeat(50_000),
    });

    expect(run).toMatchObject({ timedOut: false, stdout: "é".repeat(50_000) });
    expect(run.failure).toBeUndefined();
  });

  it("stops a process that lasts too long", async () => {
    const script = "setInterval(() => {}, 1000)";

    const run = await launchProcess(process.execPath, ["-e", script], {
      ...options,
      input: "",
      timeoutMs: 200,
    });

    expect(run.timedOut).toBe(true);
  });
});

describe("findClaude", () => {
  let root: string;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), "revisio-claude-"));
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  async function add(path: string) {
    const full = join(root, path);
    await mkdir(join(full, ".."), { recursive: true });
    await writeFile(full, "");
    return full;
  }

  const env = (...folders: string[]) => ({
    PATH: folders.map((folder) => join(root, folder)).join(delimiter),
  });

  it("takes the .exe behind the .cmd of an npm install", async () => {
    await add("npm/claude.cmd");
    const exe = await add(
      "npm/node_modules/@anthropic-ai/claude-code/bin/claude.exe",
    );

    expect(findClaude(env("empty", "npm"), "win32")).toBe(exe);
  });

  it("takes the .exe of a native install", async () => {
    const exe = await add("native/claude.exe");

    expect(findClaude(env("native"), "win32")).toBe(exe);
  });

  it("takes the binary outside Windows", async () => {
    const binary = await add("bin/claude");

    expect(findClaude(env("bin"), "linux")).toBe(binary);
  });

  it("returns nothing when Claude Code is not installed", () => {
    expect(findClaude(env("empty"), "win32")).toBeUndefined();
  });
});
