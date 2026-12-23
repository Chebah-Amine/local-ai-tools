import { fileURLToPath } from "node:url";
import { tokens } from "./steps/score.ts";

process.exitCode = await tokens(process.argv.slice(2), {
  contentDir: fileURLToPath(new URL("../../content", import.meta.url)),
  log: (message) => process.stdout.write(`${message}\n`),
  logError: (message) => process.stderr.write(`${message}\n`),
});
