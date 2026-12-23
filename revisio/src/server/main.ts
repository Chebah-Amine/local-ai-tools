import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { createHandler, PORT, startServer } from "./server.ts";

const projectDir = new URL("../../", import.meta.url);
const log = (message: string) => process.stdout.write(`${message}\n`);
const logError = (message: string) => process.stderr.write(`${message}\n`);

function readOptions() {
  try {
    return parseArgs({
      options: { open: { type: "boolean" }, content: { type: "string" } },
    }).values;
  } catch {
    logError("Usage : npm start -- [--open] [--content <dossier>]");
    process.exit(1);
  }
}

// Explorer hands the address to the default browser
function openBrowser(url: string): void {
  spawn("explorer.exe", [url], { detached: true, stdio: "ignore" })
    .on("error", () => logError(`Ouvrez ${url} dans votre navigateur.`))
    .unref();
}

const { open = false, content } = readOptions();
const server = createServer(
  createHandler(
    {
      distDir: fileURLToPath(new URL("dist", projectDir)),
      contentDir: content ?? fileURLToPath(new URL("content", projectDir)),
    },
    logError,
  ),
);

process.exitCode = await startServer(server, {
  port: PORT,
  open,
  openBrowser,
  log,
  logError,
});
