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
  return sum + (e.isDirectory() ? dirSize(p) : fs.statSync(p).size);
}, 0);

// ---------- characters ----------
function checkCharacter(d) {
  if (!d || typeof d !== "object") return "not a JSON object";
  if (typeof d.name !== "string" || !d.name.trim() || d.name.length > 40) return 'needs a "name" of 1-40 characters';
  if (!d.parts || typeof d.parts !== "object") return 'missing "parts"';
  for (const p of PARTS) {
    const q = d.parts[p];
    if (!q) return `missing part "${p}"`;
    if (typeof q.src !== "string" || !/^data:image\/(png|svg\+xml|webp|gif|jpeg);base64,/.test(q.src)) return `part "${p}" needs a base64 image data URI`;
    for (const k of ["x", "y", "w", "h"]) if (typeof q[k] !== "number" || q[k] < -20 || q[k] > 120) return `part "${p}" has a bad "${k}"`;
    if (!Array.isArray(q.pivot) || q.pivot.length !== 2 || q.pivot.some((n) => typeof n !== "number")) return `part "${p}" needs a pivot like [4, 2]`;
  }
  return null;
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
    characters.push(data);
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

    // Safety lint: flagged, not skipped. Worlds run in a sandbox either way.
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

// ---------- write dist/ ----------
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
fs.copyFileSync(path.join(root, "index.html"), path.join(dist, "index.html"));
fs.cpSync(path.join(root, "common-room"), path.join(dist, "common-room"), { recursive: true });
for (const id of validWorldDirs) {
  fs.cpSync(path.join(worldRoot, id), path.join(dist, "worlds", id), { recursive: true });
}
fs.writeFileSync(path.join(dist, "manifest.json"), JSON.stringify({ built: new Date().toISOString(), characters, worlds }));

console.log(`Built dist/: ${characters.length} character(s), ${worlds.length} world(s).`);
if (problems.length) console.log(`${problems.length} thing(s) flagged above.`);
if (strict && problems.length) process.exit(1);
