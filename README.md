# The HART Universe

A universe for HART Builders to build together. Everyone makes a small world, adds it to this repo with a pull request, and it appears on the map for everyone.

- **The map** (`index.html`) shows every world as a door, with the Common Room in the middle.
- **The Common Room** (`common-room/`) is where everyone's characters walk around.
- **Characters** live in `characters/`, one JSON file each.
- **Worlds** live in `worlds/`, one folder each.

## Add your world in six steps

1. **Build your world.** Use the starter prompt from the HART Studio guide in Claude.
2. **Download your files** and test them on your computer.
3. **Fork and clone** this repo (click Fork on GitHub, then clone your fork).
4. **Add your world.** Put your folder in `worlds/`, for example `worlds/night-market/`.
5. **Commit and open a pull request** to this repo.
6. **See your world come alive** on the map once it's merged.

Claude Code can do steps 3 to 5 for you. It reads `CLAUDE.md` in this repo and knows the rules.

## Try it on your computer

You need [Node](https://nodejs.org) (version 18 or newer). No installs after that.

```
npm run dev
```

Open the address it prints (http://localhost:8000). Run it again after you add or change a world. To check your work the way the PR check will:

```
npm run check
```

## What a world is

A folder in `worlds/` with a lowercase-and-dashes name, containing:

- `index.html`: the whole world, with CSS and JavaScript inline.
- `world.json`: tells the map about your world.

```json
{
  "name": "Night Market",
  "icon": "🏮",
  "description": "Lanterns, snacks, and one very sleepy cat.",
  "author": "Your name"
}
```

`name` is up to 40 characters, `icon` is one emoji, `description` is up to 140 characters, `author` is optional.

### Where your world sits on the map

`map.json` (owned by the repo owner) says which galaxy and ring each world is in. Ring 1 fits 6 worlds, ring 2 fits 12, and so on. You don't need to touch it. A new world that isn't listed yet goes on the outermost ring automatically, so it never pushes anyone else outward. The owner can pin a world to a place, or move it to another ring or galaxy, by editing `map.json`.

### Getting the player's character

The map sends the player's character to your world with a browser message:

```js
window.addEventListener("message", (e) => {
  if (e.data && e.data.type === "hart-character") start(e.data.character);
});
```

A character has six parts (`head`, `body`, `armL`, `armR`, `legL`, `legR`). Each part is `{ x, y, w, h, pivot: [px, py], src: "data:image/..." }`, placed in a 64 × 96 box. Draw each part as an image at its `x`, `y`, `w`, `h`. Rotate the arms and legs around their `pivot` to make them swing.

If no character arrives within one second, show a simple placeholder so your world still works on its own. `worlds/starter-garden/` shows the whole pattern. Copy it to start.

### Rules for worlds

- Keep the whole folder under 300 KB.
- No external scripts, fonts, images, links, or network requests.
- No `eval`, no `innerHTML`, no storage or cookies, and don't collect anything about the player.
- Worlds run in a sandbox on the map, so some of these would fail anyway.
- Only add your own folder. Don't edit other people's worlds or the shared files in a world PR.
- Put images and sounds inside `index.html` as `data:` URIs (base64). A separate file next to `index.html` may be blocked by some browsers, notably Safari on iPhone, under the security rules below.
- Files in a world: `.html .css .js .json .svg .png .webp .jpg .gif .mp3 .ogg .wav .txt .md`, with plain names (letters, numbers, dot, dash, underscore). Anything else is left out of the site.

### These rules are enforced, not just suggested

The build script's checks are a friendly early warning. The real protection is in the repo and the browser, and it doesn't depend on anyone's AI behaving:

- `_headers` tells the browser to block every network request from a world, block forms, and sandbox the page even when someone opens its address directly. `npm run dev` applies the same headers on your computer, so a world that breaks a rule shows errors in the browser console.
- `scripts/build.js` only copies plain files of the allowed types and rebuilds each character from known fields.
- `.github/CODEOWNERS` and the PR guard check mean a pull request that changes anything beyond one world folder or character file is flagged and needs the owner's review. Please keep world and character pull requests to their own files.

## Add a character

Add one JSON file to `characters/`, named after the character (`sunny.json`). The Common Room page has a prompt that turns an image into a character file.

## How it's put together

`npm run build` reads `characters/` and `worlds/`, checks them, and writes a `dist/` folder with a `manifest.json` listing everything. The map and the Common Room read that manifest, so adding a folder is all it takes to join the universe. Worlds with a missing or invalid `world.json` are skipped, and the build says why.

### Hosting on Cloudflare

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy` (preview command: `npx wrangler preview`)
- The built site, including the `_headers` file, is in `dist`

Every merged PR redeploys the site.
