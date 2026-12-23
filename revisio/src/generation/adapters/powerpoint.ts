import { execFile } from "node:child_process";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { RenderError, SlideRenderer } from "../ports.ts";
import { powerShellScript } from "./windows.ts";

const script = fileURLToPath(new URL("export-slides.ps1", import.meta.url));
const ABSENT_EXIT_CODE = 3;
// A dialog box opened by PowerPoint would otherwise block the command forever
const TIMEOUT_MS = 10 * 60 * 1000;

function runExport(
  source: string,
  output: string,
): Promise<RenderError | undefined> {
  const { file, args } = powerShellScript(script);
  const parameters = ["-Source", source, "-Output", output];
  return new Promise((resolve) => {
    execFile(
      file,
      [...args, ...parameters],
      { timeout: TIMEOUT_MS },
      (error, _, stderr) => {
        if (!error) return resolve(undefined);
        const code =
          error.code === ABSENT_EXIT_CODE
            ? "powerpoint-absent"
            : "render-failed";
        resolve({ code, message: stderr.trim() || error.message });
      },
    );
  });
}

/** Renders slides with the installed PowerPoint, through COM. */
export const powerPointRenderer: SlideRenderer = {
  async render(pptxPath, outputDir) {
    if (process.platform !== "win32") {
      return {
        ok: false,
        error: {
          code: "powerpoint-absent",
          message: "PowerPoint requires Windows",
        },
      };
    }
    const error = await runExport(pptxPath, outputDir);
    if (error) return { ok: false, error };
    const images = (await readdir(outputDir))
      .filter((name) => name.endsWith(".png"))
      .sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10));
    return { ok: true, value: images.map((name) => join(outputDir, name)) };
  },
};
