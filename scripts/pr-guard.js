#!/usr/bin/env node
// Checks which files a pull request changes. A normal contribution touches ONE world folder
// (worlds/<name>/...) or adds character files (characters/<name>.json) and nothing else.
// Anything else (the build script, headers, the map, workflows) needs the owner's eyes.
//
// Used by .github/workflows/pr-guard.yml, which runs trusted code from main and never
// checks out the pull request's own code. To try it by hand:
//   FILES=$'worlds/my-world/index.html\nscripts/build.js' node scripts/pr-guard.js

const { execFileSync } = require("child_process");

// Pull requests from the owner or collaborators are trusted.
const TRUSTED = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);

function listFiles() {
  if (process.env.FILES !== undefined) {
    return process.env.FILES.split("\n").filter(Boolean).map((f) => ({ filename: f, status: "modified" }));
  }
  const { REPO, PR_NUMBER } = process.env;
  const gh = (args) => JSON.parse(execFileSync("gh", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }));
  const pr = gh(["api", `repos/${REPO}/pulls/${PR_NUMBER}`]);
  if (TRUSTED.has(pr.author_association)) { console.log(`PR by a ${pr.author_association}: guard skipped.`); process.exit(0); }
  const pages = JSON.parse(execFileSync("gh", ["api", "--paginate", "--slurp", `repos/${REPO}/pulls/${PR_NUMBER}/files?per_page=100`], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }));
  return pages.flat().flatMap((f) => (f.previous_filename ? [f, { filename: f.previous_filename, status: "removed" }] : [f]));
}

const files = listFiles();
const worldDirs = new Set();
const bad = [];
for (const f of files) {
  const name = f.filename;
  let m;
  if ((m = /^worlds\/([a-z0-9][a-z0-9-]*)\/./.exec(name))) { worldDirs.add(m[1]); continue; }
  if (/^characters\/[a-z0-9][a-z0-9-]*\.json$/.test(name) && f.status !== "removed" && f.status !== "renamed") continue;
  bad.push(`${name} (${f.status})`);
}
if (worldDirs.size > 1) bad.push(`more than one world folder in one pull request: ${[...worldDirs].join(", ")}`);
if (worldDirs.size && files.some((f) => f.filename.startsWith("characters/"))) bad.push("a world and a character in the same pull request. Please send them separately");

if (!files.length) { console.log("No files changed."); process.exit(0); }
if (bad.length) {
  console.error("This pull request changes more than a world or a character:\n  - " + bad.join("\n  - "));
  console.error("\nThe owner needs to look at these before anything is merged.");
  process.exit(1);
}
console.log(`OK: ${files.length} file(s), only inside ${worldDirs.size ? "worlds/" + [...worldDirs][0] : "characters/"}.`);
