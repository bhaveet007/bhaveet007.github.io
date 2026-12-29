// Serves the built site from out/ on this computer only.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { createGzip } from "node:zlib";

const root = resolve(import.meta.dirname, "../out"), port = Number(process.env.PORT ?? 4173);
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".xml": "application/xml", ".pdf": "application/pdf", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8" };
if (!existsSync(root)) { console.error("Run npm run build first."); process.exit(1); }

createServer((req, res) => {
  let path;
  try { path = decodeURIComponent(new URL(req.url, "http://localhost").pathname); } catch { return res.writeHead(400).end(); }
  let file = join(root, path === "/" ? "index.html" : path), status = 200;
  if (existsSync(join(file, "index.html"))) file = join(file, "index.html"); // folder links, as GitHub Pages does
  if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) { file = join(root, "404.html"); status = 404; }
  const type = types[extname(file)] ?? "application/octet-stream", zip = /text|javascript|svg/.test(type) && /gzip/.test(req.headers["accept-encoding"] ?? "");
  res.writeHead(status, { "content-type": type, ...(zip && { "content-encoding": "gzip" }), "cache-control": path.startsWith("/_next/static/") ? "public, max-age=31536000, immutable" : "no-cache" });
  zip ? createReadStream(file).pipe(createGzip()).pipe(res) : createReadStream(file).pipe(res);
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}`));
