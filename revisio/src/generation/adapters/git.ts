import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import type { CodeVersion } from "../ports.ts";

const run = promisify(execFile);
const FOLDERS = ["src/ui", "src/format"];
const TIMEOUT_MS = 30 * 1000;

/**
 * Fingerprint of the files under `src/ui` and `src/format` as they are on disk,
 * committed or not. Ignored files are left out.
 */
export function gitCodeVersion(projectDir: string): CodeVersion {
  const git = async (args: string[]) => {
    const { stdout } = await run("git", args, {
      cwd: projectDir,
      timeout: TIMEOUT_MS,
      maxBuffer: 16 * 1024 * 1024,
      windowsHide: true,
    });
    return stdout;
  };
  return {
    async fingerprint() {
      try {
        const listed = await git([
          "ls-files",
          "-z",
          "--cached",
          "--others",
          "--exclude-standard",
          "--",
          ...FOLDERS,
        ]);
        // A deleted file stays listed until the deletion is staged
        const files = [...new Set(listed.split("\0"))]
          .filter((file) => file && existsSync(join(projectDir, file)))
          .sort();
        if (files.length === 0) return null;
        const hashes = (await git(["hash-object", "--", ...files]))
          .trim()
          .split("\n");
        const lines = files.map((file, index) => `${file} ${hashes[index]}`);
        return createHash("sha256").update(lines.join("\n")).digest("hex");
      } catch {
        return null;
      }
    },
  };
}
