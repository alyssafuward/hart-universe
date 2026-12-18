#!/usr/bin/env node
// Builds the site, then serves dist/ at http://localhost:8000 (no installs needed).
// Run it again after you add or change a world.

const { execFileSync } = require("child_process");
const http = require("http");
const fs = require("fs");
const path = require("path");

execFileSync(process.execPath, [path.join(__dirname, "build.js")], { stdio: "inherit" });

const dist = path.join(__dirname, "..", "dist");
const port = Number(process.env.PORT) || 8000;
const types = {
  ".html": "text/html; charset=utf-8", ".json": "application/json", ".js": "text/javascript",
  ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp"
};

// Apply the same _headers rules Cloudflare will, so problems show up on your own machine first.
const headerRules = [];
try {
  let cur = null;
  for (const line of fs.readFileSync(path.join(dist, "_headers"), "utf8").split("\n")) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    if (!/^\s/.test(line)) { cur = { re: new RegExp("^" + line.trim().replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$"), h: [] }; headerRules.push(cur); }
    else if (cur) { const i = line.indexOf(":"); cur.h.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]); }
  }
} catch (e) {}
function extraHeaders(urlPath) {
  const out = {};
  for (const r of headerRules) if (r.re.test(urlPath)) for (const [k, v] of r.h) out[k] = out[k] ? out[k] + ", " + v : v;
  return out;
}

http.createServer((req, res) => {
  let rel = decodeURIComponent(req.url.split("?")[0]);
  if (rel.endsWith("/")) rel += "index.html";
  const file = path.join(dist, path.normalize(rel));
  if (!file.startsWith(dist)) { res.writeHead(403); return res.end("Nope"); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { ...extraHeaders(req.url.split("?")[0]), "Content-Type": types[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(data);
  });
}).listen(port, () => console.log(`\nThe universe is running at http://localhost:${port}\nPress Ctrl+C to stop.`));
