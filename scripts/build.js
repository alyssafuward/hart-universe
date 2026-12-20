#!/usr/bin/env node
// Builds dist/ for the HART Universe.
//   - finds every character in characters/*.json
//   - finds every world in worlds/<name>/ (index.html + world.json)
//   - writes dist/manifest.json so the map and common room know what exists
// Run with --strict to exit with an error if anything was skipped or flagged.

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const dist = path.join(root, "dist");
const strict = process.argv.includes("--strict");

const MAX_BYTES = 300 * 1024;
const PARTS = ["head", "body", "armL", "armR", "legL", "legR"];
const problems = [];
const flag = (msg) => { problems.push(msg); console.warn("  ! " + msg); };

const readJSON = (file) => {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { return null; }
};
const dirSize = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((sum, e) => {
  const p = path.join(dir, e.name);
  return sum + (e.isDirectory() ? dirSize(p) : fs.lstatSync(p).size);
}, 0);

// Worlds may only contain plain files of these kinds. Nothing else is copied into the site.
const WORLD_EXT = new Set([".html", ".css", ".js", ".json", ".svg", ".png", ".webp", ".jpg", ".jpeg", ".gif", ".mp3", ".ogg", ".wav", ".txt", ".md"]);
const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
// Copies one world into dist, skipping symlinks, hidden files, odd names and file types we don't allow.
function copyWorld(src, dest, where, depth = 0) {
  fs.mkdirSync(dest, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, e.name), to = path.join(dest, e.name), label = `${where}/${e.name}`;
    if (!SAFE_NAME.test(e.name)) { flag(`${label}: file name not allowed (letters, numbers, dot, dash, underscore only), not copied`); continue; }
    const st = fs.lstatSync(from);
    if (st.isSymbolicLink()) { flag(`${label}: links are not allowed, not copied`); continue; }
    if (st.isDirectory()) {
      if (depth >= 3) { flag(`${label}: folders nested too deep, not copied`); continue; }
      copyWorld(from, to, label, depth + 1);
    } else if (st.isFile()) {
      if (!WORLD_EXT.has(path.extname(e.name).toLowerCase())) { flag(`${label}: file type not allowed, not copied`); continue; }
      fs.copyFileSync(from, to);
    }
  }
}

// ---------- characters ----------
function checkCharacter(d) {
  if (!d || typeof d !== "object") return "not a JSON object";
  if (typeof d.name !== "string" || !d.name.trim() || d.name.length > 40) return 'needs a "name" of 1-40 characters';
  if (!d.parts || typeof d.parts !== "object") return 'missing "parts"';
  for (const p of PARTS) {
    const q = d.parts[p];
    if (!q) return `missing part "${p}"`;
    if (typeof q.src !== "string" || !DATA_URI.test(q.src)) return `part "${p}" needs a base64 image data URI`;
    if (q.src.length > 120 * 1024) return `part "${p}" image is too big`;
    for (const k of ["x", "y", "w", "h"]) if (typeof q[k] !== "number" || q[k] < -20 || q[k] > 120) return `part "${p}" has a bad "${k}"`;
    if (!Array.isArray(q.pivot) || q.pivot.length !== 2 || q.pivot.some((n) => typeof n !== "number")) return `part "${p}" needs a pivot like [4, 2]`;
  }
  return null;
}

// Rebuild each character from known fields only, so nothing extra rides along into the site.
const DATA_URI = /^data:image\/(png|svg\+xml|webp|gif|jpeg);base64,[A-Za-z0-9+\/=]+$/;
function cleanCharacter(d) {
  const out = { name: d.name.trim(), version: 1, parts: {} };
  for (const p of PARTS) {
    const q = d.parts[p];
    out.parts[p] = { x: q.x, y: q.y, w: q.w, h: q.h, pivot: [q.pivot[0], q.pivot[1]], src: q.src };
  }
  return out;
}

const characters = [];
const charDir = path.join(root, "characters");
if (fs.existsSync(charDir)) {
  for (const file of fs.readdirSync(charDir).filter((f) => f.endsWith(".json")).sort()) {
    const full = path.join(charDir, file);
    const where = `characters/${file}`;
    if (fs.statSync(full).size > MAX_BYTES) { flag(`${where}: over 300 KB, skipped`); continue; }
    const data = readJSON(full);
    const err = checkCharacter(data);
    if (err) { flag(`${where}: ${err}, skipped`); continue; }
    characters.push(cleanCharacter(data));
  }
}

// ---------- worlds ----------
const worlds = [];
const worldRoot = path.join(root, "worlds");
const validWorldDirs = [];
if (fs.existsSync(worldRoot)) {
  const dirs = fs.readdirSync(worldRoot, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith("."))
    .map((e) => e.name).sort();
  for (const id of dirs) {
    const dir = path.join(worldRoot, id);
    const where = `worlds/${id}`;
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) { flag(`${where}: folder name must be lowercase letters, numbers and dashes, skipped`); continue; }
    if (!fs.existsSync(path.join(dir, "index.html"))) { flag(`${where}: missing index.html, skipped`); continue; }
    const meta = readJSON(path.join(dir, "world.json"));
    if (!meta) { flag(`${where}: missing or invalid world.json, skipped`); continue; }
    if (typeof meta.name !== "string" || !meta.name.trim() || meta.name.length > 40) { flag(`${where}: world.json needs a "name" of 1-40 characters, skipped`); continue; }
    if (typeof meta.icon !== "string" || !meta.icon.trim() || meta.icon.length > 8) { flag(`${where}: world.json needs one emoji as "icon", skipped`); continue; }
    if (typeof meta.description !== "string" || !meta.description.trim() || meta.description.length > 140) { flag(`${where}: world.json needs a "description" of 1-140 characters, skipped`); continue; }
    if (dirSize(dir) > MAX_BYTES) { flag(`${where}: folder is over 300 KB, skipped`); continue; }

    // Courtesy lint to help builders catch mistakes early. It is easy to get around, so it is NOT the protection.
    // The real protection is the browser sandbox plus the rules in _headers, which block network access.
    const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
    if (/https?:\/\/(?!www\.w3\.org)/i.test(html)) flag(`${where}: mentions an external URL. Worlds should not load anything from outside.`);
    if (/\beval\s*\(|new\s+Function|\.innerHTML\s*=|document\.cookie|localStorage|sessionStorage|fetch\s*\(|XMLHttpRequest/.test(html)) flag(`${where}: uses eval, innerHTML, storage or network calls. Please remove them.`);

    worlds.push({
      id,
      name: meta.name.trim(),
      icon: meta.icon.trim(),
      description: meta.description.trim(),
      author: typeof meta.author === "string" ? meta.author.trim().slice(0, 60) : "",
      path: `worlds/${id}/`
    });
    validWorldDirs.push(id);
  }
}

// ---------- map layout ----------
// map.json (owned by the repo owner) says which galaxy and ring each world sits in. Ring 1 holds up to 6 worlds,
// ring 2 up to 12, and so on. A world that is not listed yet goes on the outermost ring of the first galaxy
// (a new ring if it is full), so new worlds never push anyone already on the map outward.
// To pin a world, or move it to another ring or galaxy, edit map.json.
const ringCap = (i) => 6 * (i + 1);
const worldIds = new Set(worlds.map((w) => w.id));
const galaxies = [];
const placed = new Set();
const mapFile = readJSON(path.join(root, "map.json"));
if (!mapFile || !Array.isArray(mapFile.galaxies)) {
  flag('map.json is missing or invalid (it needs a "galaxies" list). Placing worlds automatically.');
} else {
  for (const g of mapFile.galaxies) {
    if (!g || typeof g.id !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(g.id) || typeof g.name !== "string" || !g.name.trim() || !Array.isArray(g.rings)) {
      flag("map.json: each galaxy needs a lowercase-dashes id, a name, and a list of rings, skipped"); continue;
    }
    const rings = [];
    g.rings.forEach((ring, i) => {
      const ids = [];
      for (const id of Array.isArray(ring) ? ring : []) {
        if (typeof id !== "string") continue;
        if (placed.has(id)) { flag(`map.json: "${id}" is placed more than once, ignoring the extra`); continue; }
        if (!worldIds.has(id)) continue;   // listed but not on the map right now
        placed.add(id); ids.push(id);
      }
      if (ids.length > ringCap(i)) flag(`map.json: ring ${i + 1} of "${g.id}" holds ${ids.length} worlds but fits ${ringCap(i)}`);
      rings.push(ids);
    });
    galaxies.push({ id: g.id, name: g.name.trim().slice(0, 60), rings });
  }
}
if (!galaxies.length) galaxies.push({ id: "home", name: "The HART Universe", rings: [] });
const autoPlaced = worlds.map((w) => w.id).filter((id) => !placed.has(id));
for (const id of autoPlaced) {
  const rings = galaxies[0].rings;
  if (!rings.length || rings[rings.length - 1].length >= ringCap(rings.length - 1)) rings.push([]);
  rings[rings.length - 1].push(id);
}
if (autoPlaced.length) console.log(`Placed on the outer ring automatically (add to map.json to pin): ${autoPlaced.join(", ")}`);
const order = galaxies.flatMap((g) => g.rings.flat());
worlds.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));

// ---------- write dist/ ----------
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
fs.copyFileSync(path.join(root, "index.html"), path.join(dist, "index.html"));
fs.cpSync(path.join(root, "common-room"), path.join(dist, "common-room"), { recursive: true });
for (const id of validWorldDirs) {
  copyWorld(path.join(worldRoot, id), path.join(dist, "worlds", id), `worlds/${id}`);
}

// Security headers (served by Cloudflare). The build fails in strict mode if the key protections go missing.
const headersFile = path.join(root, "_headers");
const headers = fs.existsSync(headersFile) ? fs.readFileSync(headersFile, "utf8") : "";
const needed = ["/worlds/*", "connect-src 'none'", "sandbox allow-scripts", "frame-ancestors 'self'"];
for (const n of needed) if (!headers.includes(n)) flag(`_headers is missing "${n}". The security headers must stay in place.`);
if (headers) fs.writeFileSync(path.join(dist, "_headers"), headers);
fs.writeFileSync(path.join(dist, "manifest.json"), JSON.stringify({ built: new Date().toISOString(), characters, worlds, galaxies }));

console.log(`Built dist/: ${characters.length} character(s), ${worlds.length} world(s).`);
if (problems.length) console.log(`${problems.length} thing(s) flagged above.`);
if (strict && problems.length) process.exit(1);
