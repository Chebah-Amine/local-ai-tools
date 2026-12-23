import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { delimiter, join, resolve as resolvePath } from "node:path";
import { z } from "zod";
import type { ClaudeCall } from "../../format/status.ts";
import type {
  ClaudeClient,
  ClaudeError,
  ClaudeRequest,
  ClaudeResult,
} from "../ports.ts";

export type LaunchOptions = {
  cwd: string;
  env: NodeJS.ProcessEnv;
  input: string;
  timeoutMs: number;
};

export type LaunchResult = {
  stdout: string;
  stderr: string;
  timedOut: boolean;
  /** Why the process failed, when it did. */
  failure?: string;
};

export type Launch = (
  file: string,
  args: string[],
  options: LaunchOptions,
) => Promise<LaunchResult>;

const MAX_OUTPUT_BYTES = 32 * 1024 * 1024;
const MAX_REASON_LENGTH = 500;

/** Runs a program without a shell, with `input` on its standard input. */
export const launchProcess: Launch = (file, args, options) =>
  new Promise((resolve) => {
    const { cwd, env, input, timeoutMs } = options;
    const child = execFile(
      file,
      args,
      { cwd, env, timeout: timeoutMs, maxBuffer: MAX_OUTPUT_BYTES },
      (error, stdout, stderr) =>
        resolve({
          stdout,
          stderr,
          // `killed` is also set when the output overflows the buffer
          timedOut:
            error?.killed === true &&
            error.code !== "ERR_CHILD_PROCESS_STDIO_MAXBUFFER",
          ...(error && { failure: error.message }),
        }),
    );
    // A process that exits before reading closes the pipe: the callback tells
    child.stdin?.on("error", () => {});
    child.stdin?.end(input);
  });

/**
 * Full path of the Claude Code executable found on the `PATH`. A `.cmd` cannot
 * be launched without a shell: for an npm install, take the `.exe` behind it.
 */
export function findClaude(
  env: NodeJS.ProcessEnv,
  platform: NodeJS.Platform = process.platform,
): string | undefined {
  const folders = (env.PATH ?? env.Path ?? "").split(delimiter).filter(Boolean);
  for (const folder of folders) {
    if (platform !== "win32") {
      const binary = join(folder, "claude");
      if (existsSync(binary)) return binary;
      continue;
    }
    const native = join(folder, "claude.exe");
    if (existsSync(native)) return native;
    if (!existsSync(join(folder, "claude.cmd"))) continue;
    const packaged = join(
      folder,
      "node_modules/@anthropic-ai/claude-code/bin/claude.exe",
    );
    if (existsSync(packaged)) return packaged;
  }
  return undefined;
}

/** The environment without what would bill the API instead of the plan. */
function subscriptionEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return Object.fromEntries(
    Object.entries(env).filter(
      ([name]) =>
        !/^(ANTHROPIC_(API_KEY|AUTH_TOKEN|BASE_URL|CUSTOM_HEADERS)|CLAUDE_CODE_USE_.*)$/i.test(
          name,
        ),
    ),
  );
}

function argumentsFor({
  schema,
  systemPrompt,
  settings,
}: ClaudeRequest<unknown>): string[] {
  // Claude Code rejects the `$schema` key that Zod adds
  const { $schema, ...jsonSchema } = z.toJSONSchema(schema);
  return [
    "-p",
    "--output-format",
    "json",
    "--json-schema",
    JSON.stringify(jsonSchema),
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
    systemPrompt,
    "--model",
    settings.model,
    "--effort",
    settings.effort,
    "--max-turns",
    String(settings.maxTurns),
  ];
}

const tokens = z.int().nonnegative().catch(0);
const usageSchema = z.object({
  input_tokens: tokens,
  output_tokens: z.int().nonnegative(),
  cache_read_input_tokens: tokens,
  cache_creation_input_tokens: tokens,
  output_tokens_details: z
    .object({ thinking_tokens: tokens })
    .optional()
    .catch(undefined),
});

const envelopeSchema = z.object({
  is_error: z.boolean(),
  subtype: z.string().optional(),
  api_error_status: z.number().optional().catch(undefined),
  result: z.string().optional(),
  structured_output: z.unknown(),
  usage: usageSchema.optional().catch(undefined),
});

// The request itself is refused: too long or malformed
const REFUSED_REQUEST_STATUSES = [400, 413];

/** Whether the failure comes from this request, not from Claude or the plan. */
function isRequestFailure(
  envelope: z.infer<typeof envelopeSchema> | undefined,
): boolean {
  if (!envelope?.is_error) return false;
  return (
    envelope.subtype?.startsWith("error_max_") === true ||
    REFUSED_REQUEST_STATUSES.includes(envelope.api_error_status ?? 0)
  );
}

function parseEnvelope(stdout: string) {
  try {
    return envelopeSchema.safeParse(JSON.parse(stdout)).data;
  } catch {
    return undefined;
  }
}

/** The only module that launches Claude, on the student's subscription. */
export function createClaudeClient({
  executable,
  env = process.env,
  launch = launchProcess,
}: {
  executable?: string | undefined;
  env?: NodeJS.ProcessEnv;
  launch?: Launch;
} = {}): ClaudeClient {
  return {
    async ask<T>(request: ClaudeRequest<T>): Promise<ClaudeResult<T>> {
      const started = performance.now();
      let usage: z.infer<typeof usageSchema> | undefined;
      const call = (): ClaudeCall => ({
        support: request.support,
        step: request.step,
        model: request.settings.model,
        effort: request.settings.effort,
        outputTokens: usage?.output_tokens ?? 0,
        thinkingTokens: usage?.output_tokens_details?.thinking_tokens ?? 0,
        inputTokens: usage?.input_tokens ?? 0,
        cacheReadTokens: usage?.cache_read_input_tokens ?? 0,
        cacheCreationTokens: usage?.cache_creation_input_tokens ?? 0,
        durationMs: Math.round(performance.now() - started),
        unknown: usage === undefined,
      });
      const failed = (
        code: ClaudeError["code"],
        message: string,
      ): ClaudeResult<T> => ({
        ok: false,
        error: { code, message: message.trim().slice(0, MAX_REASON_LENGTH) },
        call: call(),
      });

      try {
        const found = executable ?? findClaude(env);
        // Launched from work/<course-slug>, where a relative path would miss
        const file = found && resolvePath(found);
        if (!file || !existsSync(file)) {
          return failed(
            "claude-not-found",
            "Claude Code est introuvable : installez-le ou indiquez le chemin de claude.exe dans revisio.config.json (claude.executable).",
          );
        }
        const run = await launch(file, argumentsFor(request), {
          cwd: request.cwd,
          env: subscriptionEnv(env),
          input: request.input,
          timeoutMs: request.settings.timeoutMs,
        });
        const envelope = parseEnvelope(run.stdout);
        usage = envelope?.usage;

        if (run.timedOut) {
          return failed(
            "claude-timeout",
            `Claude n'a pas répondu en ${request.settings.timeoutMs / 60_000} min.`,
          );
        }
        if (!envelope || envelope.is_error) {
          const reason =
            envelope?.result ||
            envelope?.subtype ||
            run.stderr.trim() ||
            run.failure ||
            "réponse illisible";
          return failed(
            isRequestFailure(envelope) ? "claude-failed" : "claude-unavailable",
            `Claude a échoué : ${reason}`,
          );
        }
        const answer = request.schema.safeParse(envelope.structured_output);
        if (!answer.success) {
          return failed(
            "invalid-output",
            `La réponse de Claude ne suit pas le schéma : ${z.prettifyError(answer.error)}`,
          );
        }
        return { ok: true, value: answer.data, call: call() };
      } catch (error) {
        return failed(
          "claude-unavailable",
          `Claude a échoué : ${String(error)}`,
        );
      }
    },
  };
}
