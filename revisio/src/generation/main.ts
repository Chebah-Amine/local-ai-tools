import { fileURLToPath } from "node:url";
import { createClaudeClient } from "./adapters/claude.ts";
import { edgeRenderer } from "./adapters/edge.ts";
import { gitCodeVersion } from "./adapters/git.ts";
import { powerPointRenderer } from "./adapters/powerpoint.ts";
import { windowsNotifier } from "./adapters/windows.ts";
import { loadConfig } from "./config.ts";
import { generate } from "./generate.ts";

const projectDir = new URL("../../", import.meta.url);
const config = await loadConfig(new URL("revisio.config.json", projectDir));

process.exitCode = await generate(process.argv.slice(2), {
  coursesDir: fileURLToPath(new URL("cours", projectDir)),
  workDir: fileURLToPath(new URL("work", projectDir)),
  contentDir: fileURLToPath(new URL("content", projectDir)),
  claude: createClaudeClient({ executable: config.claude.executable }),
  config,
  renderer: powerPointRenderer,
  diagramRenderer: edgeRenderer,
  notifier: windowsNotifier,
  codeVersion: gitCodeVersion(fileURLToPath(projectDir)),
  log: (message) => process.stdout.write(`${message}\n`),
  logError: (message) => process.stderr.write(`${message}\n`),
});
