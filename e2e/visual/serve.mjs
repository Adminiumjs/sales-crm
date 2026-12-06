/**
 * The visual stage's build (`dist-visual/`), served at `/stage/`: the page
 * itself at `/stage/`, its files under it, nothing else. No proxy and no API:
 * the stage plays the server in the page (`src/stage/world.ts`).
 *
 *   node e2e/visual/serve.mjs [port]     (default 5779)
 */
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "../../dist-visual");
/** A business's own skin package, as Adminium serves an install's skin folder at a shop's own root (`/_skin/<pin>/`). */
const SKIN = "/_skin/local-fernlight-skin.1.0.0/";
const SKIN_ROOT = resolve(import.meta.dirname, "../../skins/fernlight");
const PAGE = join(ROOT, "e2e/visual/stage/index.html");
const BASE = "/stage/";
const PORT = Number(process.argv[2] ?? process.env.VISUAL_PORT ?? 5779);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".txt": "text/plain; charset=utf-8",
};

function file(path) {
  try {
    return statSync(path).isFile() ? path : null;
  } catch {
    return null;
  }
}

createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (url.pathname.startsWith(SKIN)) {
    const rel = normalize(decodeURIComponent(url.pathname.slice(SKIN.length))).replace(/^(\.\.[/\\])+/, "");
    const path = file(join(SKIN_ROOT, rel));
    if (path === null) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream", "cache-control": "no-store" });
    createReadStream(path).pipe(res);
    return;
  }
  if (!url.pathname.startsWith(BASE)) {
    res.writeHead(404).end();
    return;
  }
  const rel = normalize(decodeURIComponent(url.pathname.slice(BASE.length))).replace(/^(\.\.[/\\])+/, "");
  // A path with no extension is one of the side's own addresses (a legal page, "Cancel a contract"): the page.
  const path = rel === "" || rel === "." || extname(rel) === "" ? PAGE : file(join(ROOT, rel));
  if (path === null) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream", "cache-control": "no-store" });
  createReadStream(path).pipe(res);
}).listen(PORT, "127.0.0.1", () => {
  console.log(`visual stage on http://127.0.0.1:${PORT}${BASE}`);
});
