import { mkdtemp, readdir, readFile, rename, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { writeJson } from "../../src/generation/steps/files.ts";

vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  return { ...actual, rename: vi.fn(actual.rename) };
});

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "revisio-files-"));
  vi.mocked(rename).mockClear();
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

const failure = (code: string) => Object.assign(new Error(code), { code });

describe("writeJson", () => {
  it("retries a replacement refused because the file is held open", async () => {
    vi.mocked(rename).mockRejectedValueOnce(failure("EPERM"));

    await writeJson(join(folder, "a.json"), { value: 1 });

    expect(await readFile(join(folder, "a.json"), "utf8")).toContain("1");
    expect(rename).toHaveBeenCalledTimes(2);
  });

  it("gives up at once on another error and leaves no temporary file", async () => {
    vi.mocked(rename).mockRejectedValueOnce(failure("ENOSPC"));

    await expect(writeJson(join(folder, "a.json"), {})).rejects.toThrow(
      "ENOSPC",
    );

    expect(rename).toHaveBeenCalledTimes(1);
    expect(await readdir(folder)).toEqual([]);
  });
});
