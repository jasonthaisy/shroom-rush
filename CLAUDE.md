# Shroom Rush

A cute wave shooter for the browser, in three.js (r160, in `vendor/`), without a build step or a package manager. Solo or co-op up to 5 players.
Run it: `python3 -m http.server 8000 --bind 127.0.0.1`, then open http://localhost:8000. If the port is taken, the owner's server is probably running already: use it, or another port. Dev mode and test keys: see `README.md`.

- `src/main.js` game loop; `map.js` and its areas = Shroom Town; `mansion*.js`, `funhouse*.js` = Funhouse Mansion; `monsters.js`, `waves.js`, `weapons.js` = rules; `coop.js`, `net.js`, `names.js` = co-op; `stage.js` = the heroes on the main menu.
- `src/sculpted.js` (monsters), `props.js` (everything else), `characters.js` (heroes; `hero-faces.js` paints their faces) load the models in `assets/`, which the scripts in `tools/blender/` make.
- `tools/bench/` compares old and new in headless Chrome. `docs/blender-guide.md` = how to make art. `docs/ui-guide.md` = the look of the HUD and menus. `docs/graphics-upgrade.md` = history only.

## Art
- Make every new or changed visible object, character, gun or prop in Blender, with a script in `tools/blender/` that builds it from nothing. Never model by hand and never edit a `.glb`: the next run of the script would undo it.
- Do not add new shapes from three.js primitives. Exceptions: the simple look used when a file is missing, and the effects listed in the guide.
- Read `docs/blender-guide.md` before you make or change an asset. Then copy the nearest existing script, or `template_monster.py` / `template_prop.py`.
- Style: clean, hand-painted, chibi, in the spirit of MapleStory. Keep the personality, colours, size and position of things that exist.
- Work only in the Blender scene "Shroom Rush". Never touch the other scenes, and never save, open or reset the file: it is the owner's live Blender with unsaved work.
- Never bypass the face check in `kit.py`: a malformed face crashes Blender itself.
- Keep a simple fallback for every model. The game must run with any one file missing.
- Do not raise draw calls or triangles in total. Limits are in the guide.

## UI
- Read `docs/ui-guide.md` before you change the HUD, a menu or any other screen. In short: light, slightly see-through slanted lettering on the game, no boxes, colour only where it means something.
- Icons for the UI come from `tools/blender/hud.py`.

## Rules of the game
- Never change existing collision, gate order, spawn order or seeded random calls for the sake of looks. A new solid prop may block its own cells; how is in the guide. Co-op matches things by their index.
- What a guest sees must come from what the host sends: change both sides together.

## Tests
- Compare old and new with `tools/bench` before you call an asset done: `tools/bench/recheck.sh <folder outside the repo>`.
- Never run the same side (old, new, miss) twice at once. Run timings alone.
- Co-op tests need `?local` in every address, inner frames too. Without it the page contacts the public co-op server.
- There is no node and no Pillow here. Use `python3`, `sips` and headless Chrome.
- Say plainly what was not tested: slower computers, other browsers and co-op over a real network never were.

## Working here
- Keep temporary files outside the repo. No home-folder paths, names or email addresses in any file.
- Comments in the code: short and plain, like the existing ones.
- Commit or push only when asked. Stop only programs that you started.
