import { access } from "node:fs/promises";
import { join } from "node:path";
import { runsSchema, STATUS_FORMAT_VERSION } from "../../format/status.ts";
import type { CodeVersion } from "../ports.ts";
import { readJson, writeJson } from "./files.ts";

export type RunInput = {
  /** `content/<course-slug>`. */
  contentDir: string;
  codeVersion: CodeVersion;
  logError: (message: string) => void;
};

/**
 * Notes in `runs.json` the code fingerprint at the start and end of one run.
 * Nothing is written before the course has a split status, and nothing here
 * ever fails the generation. A course split before its first noted run gets an
 * unknown run first: what came before cannot be proven.
 */
export async function trackRun({
  contentDir,
  codeVersion,
  logError,
}: RunInput) {
  const path = join(contentDir, "runs.json");
  const fingerprint = () => codeVersion.fingerprint().catch(() => null);
  const exists = (file: string) =>
    access(file).then(
      () => true,
      () => false,
    );
  const isSplit = () => exists(join(contentDir, "course.status.json"));
  const earlier = (await isSplit()) && !(await exists(path));
  const unknown = { start: null, end: null };
  const start = await fingerprint();
  let index: number | undefined;
  let reported = false;
  const report = (reason: string) => {
    if (!reported) logError(`L'exécution n'est pas notée : ${reason}`);
    reported = true;
  };

  const write = async (end?: string | null) => {
    try {
      if (!(await isSplit())) return;
      const previous = await readJson(path, runsSchema);
      // Left as it is: overwriting it would lose the earlier runs
      if (!previous.ok) {
        return report(`runs.json illisible : ${previous.error.message}`);
      }
      const runs = [...(previous.value?.runs ?? (earlier ? [unknown] : []))];
      index ??= runs.length;
      runs[index] = { start, ...(end !== undefined && { end }) };
      await writeJson(path, { formatVersion: STATUS_FORMAT_VERSION, runs });
    } catch (error) {
      report(String(error));
    }
  };

  return {
    started: () => write(),
    ended: async () => write(await fingerprint()),
  };
}
