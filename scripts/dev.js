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

http.createServer((req, res) => {
  let rel = decodeURIComponent(req.url.split("?")[0]);
  if (rel.endsWith("/")) rel += "index.html";
  const file = path.join(dist, path.normalize(rel));
  if (!file.startsWith(dist)) { res.writeHead(403); return res.end("Nope"); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(data);
  });
}).listen(port, () => console.log(`\nThe universe is running at http://localhost:${port}\nPress Ctrl+C to stop.`));
