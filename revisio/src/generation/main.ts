import { fileURLToPath } from "node:url";
import { powerPointRenderer } from "./adapters/powerpoint.ts";
import { windowsNotifier } from "./adapters/windows.ts";
import { generate } from "./generate.ts";

const projectDir = new URL("../../", import.meta.url);

process.exitCode = await generate(process.argv.slice(2), {
  coursesDir: fileURLToPath(new URL("cours", projectDir)),
  workDir: fileURLToPath(new URL("work", projectDir)),
  renderer: powerPointRenderer,
  notifier: windowsNotifier,
  log: (message) => process.stdout.write(`${message}\n`),
  logError: (message) => process.stderr.write(`${message}\n`),
});
