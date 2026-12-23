import { execFile } from "node:child_process";
import { afterEach, describe, expect, it, vi } from "vitest";
import { windowsNotifier } from "../../src/generation/adapters/windows.ts";

// Passes through, so that the Windows test below still sends for real
vi.mock("node:child_process", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:child_process")>();
  return { ...actual, execFile: vi.fn(actual.execFile) };
});

const platform = Object.getOwnPropertyDescriptor(process, "platform") ?? {};

function pretendPlatform(value: NodeJS.Platform) {
  Object.defineProperty(process, "platform", { value });
}

afterEach(() => {
  Object.defineProperty(process, "platform", platform);
  vi.mocked(execFile).mockClear();
});

describe("windowsNotifier", () => {
  it("returns an error outside Windows without starting a process", async () => {
    pretendPlatform("linux");

    expect(await windowsNotifier.notify("Revisio", "Texte")).toMatchObject({
      ok: false,
      error: { code: "notify-failed" },
    });
    expect(execFile).not.toHaveBeenCalled();
  });

  it("returns the reason given by a failing script", async () => {
    pretendPlatform("win32");
    vi.mocked(execFile).mockImplementationOnce(((...args: unknown[]) => {
      const done = args.at(-1) as (...result: unknown[]) => void;
      done(new Error("Command failed"), "", "disabled\r\n");
    }) as unknown as typeof execFile);

    expect(await windowsNotifier.notify("Revisio", "Texte")).toEqual({
      ok: false,
      error: { code: "notify-failed", message: "disabled" },
    });
  });
});

// Shows a real notification: local Windows only, never in CI
describe.skipIf(process.platform !== "win32" || Boolean(process.env.CI))(
  "windowsNotifier on this computer",
  () => {
    it("sends a notification", async () => {
      expect(
        await windowsNotifier.notify(
          "Revisio",
          "Essai : « accents é » & <balises>",
        ),
      ).toEqual({ ok: true });
    }, 60_000);
  },
);
