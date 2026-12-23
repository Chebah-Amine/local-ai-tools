import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const projectRoot = fileURLToPath(new URL("..", import.meta.url));

describe("course data stays out of the public repository", () => {
  it.each(["cours/x", "work/x", "content/x"])(
    "ignores %s through revisio/.gitignore",
    (path) => {
      const { stdout } = spawnSync("git", ["check-ignore", "-v", path], {
        cwd: projectRoot,
        encoding: "utf8",
      });

      // The source must be revisio/.gitignore and the rule must not be a "!" one
      expect(stdout, `${path} is not ignored`).toMatch(
        /^revisio\/\.gitignore:\d+:[^!]/,
      );
    },
  );
});
