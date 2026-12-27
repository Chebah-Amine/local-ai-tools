import { readdir, readFile, realpath, stat } from "node:fs/promises";
import type {
  IncomingMessage,
  RequestListener,
  Server,
  ServerResponse,
} from "node:http";
import { extname, isAbsolute, join, relative, sep } from "node:path";
import { type Catalog, catalogSchema } from "../format/catalog.ts";

export const PORT = 4317;

const HOSTS = [`127.0.0.1:${PORT}`, `localhost:${PORT}`];

const CONTENT_TYPES: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

/** Error codes of a path that names no file. */
const ABSENT = ["ENOENT", "ENOTDIR", "ENAMETOOLONG", "EINVAL"];

type Directories = { distDir: string; contentDir: string };

type Reply = { status: number; type: string; body: string | Buffer };

const refusal = (status: number, message: string): Reply => ({
  status,
  type: "text/plain; charset=utf-8",
  body: message,
});

const forbidden = refusal(403, "Accès refusé.");
const notFound = refusal(404, "Fichier introuvable.");
const noContent = refusal(204, "");

const isAbsent = (error: unknown) =>
  ABSENT.includes((error as NodeJS.ErrnoException).code ?? "");

/**
 * Segments of a raw request path, decoded one by one before any URL
 * normalisation, so that no escape can hide a way out of the served folder.
 */
function pathSegments(url: string): string[] | Reply {
  const path = url.split(/[?#]/, 1)[0] ?? "";
  if (!path.startsWith("/")) return forbidden;
  const segments: string[] = [];
  for (const raw of path.split("/")) {
    let segment: string;
    try {
      segment = decodeURIComponent(raw);
    } catch {
      return refusal(400, "Adresse mal encodée.");
    }
    // Windows drops trailing dots and spaces; ":" names a drive or a stream
    if (/[\\/:\0]|[. ]$/.test(segment)) return forbidden;
    if (segment) segments.push(segment);
  }
  return segments;
}

async function fileReply(root: string, segments: string[]): Promise<Reply> {
  try {
    const realRoot = await realpath(root);
    const path = await realpath(join(realRoot, ...segments));
    const inside = relative(realRoot, path);
    if (isAbsolute(inside) || inside.split(sep)[0] === "..") return forbidden;
    if (!(await stat(path)).isFile()) return notFound;
    return {
      status: 200,
      type:
        CONTENT_TYPES[extname(path).toLowerCase()] ??
        "application/octet-stream",
      body: await readFile(path),
    };
  } catch (error) {
    if (isAbsent(error)) return notFound;
    throw error;
  }
}

/** Folders of `content/` that hold a course, split or not. */
async function catalogReply(contentDir: string): Promise<Reply> {
  const entries = await readdir(contentDir, { withFileTypes: true }).catch(
    (error: unknown) => {
      if (isAbsent(error)) return [];
      throw error;
    },
  );
  const courses: Catalog["courses"] = [];
  for (const entry of entries) {
    const slug = catalogSchema.shape.courses.element.safeParse(entry.name);
    if (!entry.isDirectory() || !slug.success) continue;
    const files = await readdir(join(contentDir, slug.data));
    // A first split that failed leaves only its status
    if (files.includes("course.json") || files.includes("course.status.json")) {
      courses.push(slug.data);
    }
  }
  return {
    status: 200,
    type: "application/json; charset=utf-8",
    body: JSON.stringify({ courses: courses.sort() } satisfies Catalog),
  };
}

async function reply(
  request: IncomingMessage,
  { distDir, contentDir }: Directories,
): Promise<Reply> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return refusal(405, "Méthode non autorisée.");
  }
  // A foreign name resolving to this computer must not read the courses
  if (!HOSTS.includes(request.headers.host ?? "")) return forbidden;
  const segments = pathSegments(request.url ?? "");
  if (!Array.isArray(segments)) return segments;
  const [first, ...rest] = segments;
  if (first !== "content") {
    return fileReply(distDir, first ? segments : ["index.html"]);
  }
  if (rest.length === 1 && rest[0] === "index.json") {
    return catalogReply(contentDir);
  }
  const file = await fileReply(contentDir, rest);
  // The interface asks for files that may well not exist: with `?optional`
  // their absence is no error, which the browser would log
  return file === notFound && request.url?.endsWith("?optional")
    ? noContent
    : file;
}

function send(
  request: IncomingMessage,
  response: ServerResponse,
  { status, type, body }: Reply,
): void {
  response.writeHead(status, {
    // A 204 has no body to describe
    ...(status !== 204 && {
      "Content-Type": type,
      "Content-Length": Buffer.byteLength(body),
    }),
    // Nothing comes from the Internet, and a new generation shows on reload
    // Diagrams are images of `data:` addresses
    "Content-Security-Policy": "default-src 'self'; img-src 'self' data:",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
    ...(status === 405 ? { Allow: "GET, HEAD" } : {}),
  });
  response.end(request.method === "HEAD" ? undefined : body);
}

/** Read-only access to the built interface and to `content/`. */
export function createHandler(
  directories: Directories,
  logError: (message: string) => void,
): RequestListener {
  return (request, response) => {
    reply(request, directories)
      .catch((error: unknown) => {
        logError(`Lecture impossible : ${String(error)}`);
        return refusal(500, "Lecture impossible.");
      })
      .then((result) => send(request, response, result));
  };
}

type Start = {
  port: number;
  open: boolean;
  openBrowser: (url: string) => void;
  log: (message: string) => void;
  logError: (message: string) => void;
  /** Whether what already listens on the port is this application. */
  isRevisio?: (url: string) => Promise<boolean>;
};

/** Whether a Revisio server answers at this address. */
export async function answersAsRevisio(url: string): Promise<boolean> {
  try {
    const response = await fetch(`${url}/content/index.json`, {
      signal: AbortSignal.timeout(2000),
    });
    return catalogSchema.safeParse(await response.json()).success;
  } catch {
    return false;
  }
}

/**
 * Listens on the loopback address only. Resolves to the exit code of a start
 * that failed, or to 0 once the application is listening.
 */
export function startServer(
  server: Server,
  {
    port,
    open,
    openBrowser,
    log,
    logError,
    isRevisio = answersAsRevisio,
  }: Start,
): Promise<number> {
  const url = `http://127.0.0.1:${port}`;
  return new Promise((resolve) => {
    server.once("error", (error: NodeJS.ErrnoException) => {
      if (error.code !== "EADDRINUSE") {
        logError(`Démarrage impossible : ${error.message}`);
        resolve(1);
        return;
      }
      void isRevisio(url).then((running) => {
        logError(
          running
            ? `Le port ${port} est déjà pris : Revisio est déjà ouvert sur ${url}.`
            : `Le port ${port} est déjà pris par un autre programme : fermez-le puis relancez Revisio.`,
        );
        if (running && open) openBrowser(url);
        resolve(running && open ? 0 : 1);
      });
    });
    server.listen(port, "127.0.0.1", () => {
      log(`Revisio est ouvert sur ${url} (Ctrl+C pour l'arrêter).`);
      if (open) openBrowser(url);
      resolve(0);
    });
  });
}
