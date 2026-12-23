import { randomUUID } from "node:crypto";
import { mkdir, readdir, rm, rmdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

export type Lock =
  | { ok: true; release: () => Promise<void> }
  /** `file` is the lock of the run in progress. */
  | { ok: false; file: string };

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // The process exists but belongs to someone else
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

/**
 * Keeps a second run of one course out. Each run creates its own file before it
 * looks for the others, so two runs can never both pass.
 */
export async function lockCourse(workDir: string, slug: string): Promise<Lock> {
  const created = await mkdir(workDir, { recursive: true });
  const prefix = `${slug}.lock-`;
  const own = `${prefix}${process.pid}-${randomUUID()}`;
  await writeFile(join(workDir, own), "");

  const release = async () => {
    await rm(join(workDir, own), { force: true });
    if (created === undefined) return;
    // Not empty once something else was written there: then it stays
    await rmdir(workDir).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOTEMPTY" && error.code !== "ENOENT") throw error;
    });
  };

  for (const file of await readdir(workDir)) {
    if (file === own || !file.startsWith(prefix)) continue;
    if (isAlive(Number.parseInt(file.slice(prefix.length), 10))) {
      await release();
      return { ok: false, file: join(workDir, file) };
    }
    await rm(join(workDir, file), { force: true });
  }
  return { ok: true, release };
}
