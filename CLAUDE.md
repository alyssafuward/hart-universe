# Instructions for Claude working in this repo

This repo is the HART Universe: a shared map, a Common Room, and a world per contributor. Most people here are beginners adding their first world through a pull request. Explain each step in one plain sentence, and ask before anything that sends data to GitHub (fork, push, PR).

Read `README.md` for the world contract (folder layout, `world.json`, how the character arrives).

## When someone wants to add a world

1. Make sure they work on their own fork and a new branch named `add-world-<world-name>`. Never push to the original repo.
2. Put the world in `worlds/<name>/` with `index.html` and `world.json`. The folder name uses lowercase letters, numbers and dashes.
3. Add only that folder. Do not edit, rename, or delete anyone else's files. Do not change `index.html`, `common-room/`, `scripts/`, or `characters/` in a world PR unless the person asks.
4. Run `npm run check`. Fix anything it flags in their world. Then run `npm run dev` and confirm the world appears on the map and opens.
5. Commit with a clear message such as `Add Night Market world`, push the branch to their fork, and open a PR to the original repo with the world name, a one-line description, and how to try it.

## Rules every world must follow

- Under 300 KB for the whole folder.
- No external scripts, fonts, images, links, or network requests.
- No `eval`, `innerHTML`, `localStorage`, cookies, or collecting anything about the player.
- The world must still work when no character arrives within one second (use a placeholder).

## When someone wants to add a character

Add one file to `characters/` named after the character, in the six-part format shown in `README.md` and `characters/sunny.json`. Keep it under 100 KB.

## Safety is built into the repo (don't weaken it)

- Never edit `_headers`, `scripts/build.js`, `scripts/pr-guard.js`, `.github/`, or `wrangler.jsonc` in a world or character PR, and never loosen the rules in them to make something work. If a world needs a blocked capability, change the world.
- A world PR changes exactly one folder under `worlds/`. A character PR adds files under `characters/`. Nothing else.
- `npm run dev` applies the real security headers. Fix any console errors it shows for your world.
