import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import {
  createServer,
  type IncomingHttpHeaders,
  request,
  type Server,
} from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createHandler, startServer } from "../../src/server/server.ts";

let sandbox: string;
let server: Server;
let port: number;

function put(path: string, content = "{}") {
  const full = join(sandbox, path);
  mkdirSync(join(full, ".."), { recursive: true });
  writeFileSync(full, content);
}

beforeAll(async () => {
  sandbox = mkdtempSync(join(tmpdir(), "revisio-server-"));
  put("package.json", "secret");
  put("outside/secret.json", "secret");
  put("dist/index.html", "<h1>Revisio</h1>");
  put("dist/assets/app.js", "export {};");
  put("content/first/course.json", '{"title":"First"}');
  put("content/unsplit/course.status.json");
  put("content/empty/notes.txt");
  put("content/Not A Slug/course.json");
  // A junction needs no right on Windows; the type is ignored elsewhere
  symlinkSync(
    join(sandbox, "outside"),
    join(sandbox, "content", "first", "link"),
    "junction",
  );
  server = createServer(
    createHandler(
      {
        distDir: join(sandbox, "dist"),
        contentDir: join(sandbox, "content"),
      },
      () => {},
    ),
  );
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  port = (server.address() as AddressInfo).port;
});

afterAll(async () => {
  await new Promise((done) => server.close(done));
  rmSync(sandbox, { recursive: true, force: true });
});

type Answer = { status: number; headers: IncomingHttpHeaders; body: string };

// `node:http` sends the path as written, without URL normalisation
function ask(path: string, method = "GET", host = "127.0.0.1:4317") {
  return new Promise<Answer>((done, fail) => {
    request(
      { host: "127.0.0.1", port, path, method, headers: { host } },
      (response) => {
        let body = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          body += chunk;
        });
        response.on("end", () =>
          done({
            status: response.statusCode ?? 0,
            headers: response.headers,
            body,
          }),
        );
      },
    )
      .on("error", fail)
      .end();
  });
}

describe("local server", () => {
  it.each([
    ["/", "text/html", "<h1>Revisio</h1>"],
    ["/assets/app.js", "text/javascript", "export {};"],
    ["/content/first/course.json", "application/json", '{"title":"First"}'],
  ])("serves %s", async (path, type, content) => {
    const got = await ask(path);
    const head = await ask(path, "HEAD");

    expect(got.status).toBe(200);
    expect(got.headers["content-type"]).toContain(type);
    expect(got.headers["content-security-policy"]).toBe("default-src 'self'");
    expect(got.headers["x-content-type-options"]).toBe("nosniff");
    expect(got.headers["cache-control"]).toBe("no-store");
    expect(got.body).toBe(content);
    expect(head.status).toBe(200);
    expect(head.headers["content-length"]).toBe(got.headers["content-length"]);
    expect(head.body).toBe("");
  });

  it.each(["/nothing.js", "/content/first/nothing.json", "/assets"])(
    "answers 404 for %s",
    async (path) => {
      expect((await ask(path)).status).toBe(404);
    },
  );

  it("lists the folders that hold a course or its split status", async () => {
    const { body } = await ask("/content/index.json");

    expect(JSON.parse(body)).toEqual({ courses: ["first", "unsplit"] });
  });

  it.each(["POST", "PUT", "DELETE"])("refuses %s", async (method) => {
    expect((await ask("/", method)).status).toBe(405);
  });

  it.each([
    "/content/../package.json",
    "/../package.json",
    "/content/%2e%2e/package.json",
    "/content/%2E%2E%2Fpackage.json",
    "/content/..%5cpackage.json",
    "/content\\..\\package.json",
    "/content/..%20/package.json",
    "/content/C:/Windows/win.ini",
    "/content/first/course.json::$DATA",
    "/content/first/course.json%00",
    "/content/first/link/secret.json",
  ])("refuses the path %s", async (path) => {
    const { status, body } = await ask(path);

    expect(status).toBe(403);
    expect(body).not.toContain("secret");
  });

  it("refuses a badly encoded path", async () => {
    expect((await ask("/content/%E0%A4%A")).status).toBe(400);
  });

  it("accepts localhost and refuses any other host", async () => {
    expect((await ask("/", "GET", "localhost:4317")).status).toBe(200);
    expect((await ask("/", "GET", "evil.example:4317")).status).toBe(403);
    expect((await ask("/", "GET", "127.0.0.1")).status).toBe(403);
  });

  it.each([
    { open: true, code: 0, opened: 1 },
    { open: false, code: 1, opened: 0 },
  ])(
    "explains a taken port (--open: $open)",
    async ({ open, code, opened }) => {
      const openBrowser = vi.fn();
      const logError = vi.fn();

      const result = await startServer(createServer(), {
        port,
        open,
        openBrowser,
        log: () => {},
        logError,
      });

      expect(result).toBe(code);
      expect(openBrowser).toHaveBeenCalledTimes(opened);
      expect(logError.mock.calls[0]?.[0]).toContain("déjà pris");
    },
  );
});
