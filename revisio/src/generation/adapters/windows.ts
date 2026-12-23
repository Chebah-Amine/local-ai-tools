import { execFile } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Notifier, NotifyResult } from "../ports.ts";

const script = fileURLToPath(new URL("notify.ps1", import.meta.url));
const TIMEOUT_MS = 30 * 1000;

/** The executable and arguments that run a script with Windows PowerShell. */
export function powerShellScript(path: string): {
  file: string;
  args: string[];
} {
  return {
    file: join(
      process.env.SystemRoot ?? "C:\\Windows",
      "System32/WindowsPowerShell/v1.0/powershell.exe",
    ),
    args: [
      "-NoProfile",
      "-NonInteractive",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      path,
    ],
  };
}

const failed = (message: string): NotifyResult => ({
  ok: false,
  error: { code: "notify-failed", message },
});

/** Sends a Windows toast notification. */
export const windowsNotifier: Notifier = {
  async notify(title, text) {
    if (process.platform !== "win32") {
      return failed("Notifications require Windows");
    }
    const { file, args } = powerShellScript(script);
    return new Promise((resolve) => {
      execFile(
        file,
        [...args, "-Title", title, "-Text", text],
        { timeout: TIMEOUT_MS },
        (error, _, stderr) => {
          if (!error) return resolve({ ok: true });
          resolve(failed(stderr.trim() || error.message));
        },
      );
    });
  },
};
