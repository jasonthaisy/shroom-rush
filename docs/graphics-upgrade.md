# Graphics upgrade ledger

**Finished 2026-12-27. To make or change an asset, read `docs/blender-guide.md`. This file is history; some of its early statements were overtaken by later batches.**

Single source of truth for the Blender asset upgrade. Goal: noticeably better looking, same frame rate as today.
Audited 2026-12-26 at commit 9f872fc (three.js r160, Blender 5.3.1). Line numbers refer to that commit.

## Status

| Step | State |
|---|---|
| Phase 1 code audit | done |
| Export spec checked with throwaway test files | done (axes, names, vertex colours, bone rest pose, hero round trip) |
| Art direction | decided 2026-12-26: clean, hand-painted chibi in the MapleStory spirit. Keep every original expression and behaviour; Blender only upgrades the looks |
| Loader + Puffcap pilot (with Grumpy Puffcap, King Truffle, Grumpy King) | done, approved by Jason 2026-12-26 |
| Town landmarks: trees, houses, shops, gates, giant mushrooms, grass tufts | done, approved by Jason 2026-12-26 ("i love the new direction") |
| Everything else, both maps | approved to go ahead 2026-12-26; see Batch plan |

## Measured baseline

Real game in headless Chrome, 1920x993 window, Apple M5. Main = colour pass. Shadow = extra calls, every second frame (`main.js:627`).
Monsters stood still in one block in front of the camera, all in view. Frame times on an M5 say nothing about weak machines: use calls and triangles as the gate.

| Scene | Main calls | Main tris | Shadow calls | Shadow tris |
|---|---|---|---|---|
| Town, no monsters, start, 4 headings | 217-448 | 95k-170k | 177 | 61k |
| Town, no monsters, most calls found | 580 | 175k | 101 | 34k |
| Town, 40 grumpy monsters (solo cap) | 496 | 272k | 289 | 102k |
| Town, 85 (4 players) | 806 | 470k | 414 | 149k |
| Town, 100 (5 players) | 905 | 536k | 454 | 164k |
| Mansion, no monsters, start, 4 headings | 339-426 | 55k-80k | 152 | 43k |
| Mansion, 40 / 85 / 100 | 709 / 1,099 / 1,227 | 294k / 552k / 635k | 287 / 430 / 476 | 104k / 170k / 190k |

The crowd rows use the start position facing yaw 0, not the busiest view.

## Hard budgets

| Asset | Triangles | Visible meshes (= draw calls) | Shadow casters | File |
|---|---|---|---|---|
| Regular monster | 3,000 | today's count for that kind, and never over 8 | today's count; about 1,500 tris if the total falls | 200 KB |
| Boss | 4,500 (Mirage and clone 8,000) | today's count | 2-3 (Mirage: 0) | 300 KB |
| Hero | 2,000 | 2 skinned meshes, 7 joints, 1 texture | 2 | 275 KB |
| Large prop (house, mill) | 1,550 (house; only 400 throw shadows) | 1 material after baking | yes | 100 KB |
| Medium prop (station, gate, stall) | 600 | 1, plus one per moving part | yes | 60 KB |
| Repeated prop (burrow, crystal, crate) | 500 / 200 / 100 | baked or instanced | yes | 30 KB |
| Pine / oak | 90 / 65 | 1 each (3 today) | yes | 10 KB |
| Shared world atlas | - | one for all props, 1024 px max | - | 256 KB |

Whole-scene gate, same scene old against new: aim for no rise in draw calls (either pass), colour-pass triangles, or colour + shadow triangles together.
**Tolerance, decided by Jason 2026-12-26: 2-4% over is fine when it buys better graphics.** It is a total against the original (commit 9f872fc), not an allowance per batch, and frame times must stay level.
Measured per view; a lone view slightly above 4% is noted, not hidden. Original map totals, same tolerance: town 451k tris / 899 drawables, mansion 136k / 882.
Added download ceiling: 6 MB in total (assets are 1.3 MB today). This is a loading-time choice, not a frame-rate limit.

## Monster rig contract

`makeMonster(id)` (`models.js:168`) returns direct references. Names matter only to the new loader. The animator (`animate.js`) overwrites
the listed channels with absolute values, so every animated node needs rest rotation 0 and scale 1.

| Node | Parent | Written channels | Origin |
|---|---|---|---|
| root | scene | position, rotation.y, scale | ground centre |
| body | root | position.y, rotation, scale | ground centre |
| foot_* | **root**, not body | position.y (from rest), rotation.x | foot centre |
| mound | **root** | position.x, scale, visible | ground centre |
| eyes_open | body | scale.y, visible | eye centre |
| eyes_shut, eyes_ko, lips | body | visible | any |
| cap | body | scale, rotation.z | cap base |
| ear_L/R | body | rotation x, z | ear base |
| arm_L/R | body | rotation.z | shoulder |
| wing_L/R | body | rotation.z | wing root |
| tail | body | rotation.y | attachment |

Array order: pairs are [-x, +x]. Four feet are [-x front, -x back, +x front, +x back]. In Blender the model faces -Y, so its **left is +X**.
`eyes.open/shut/ko/lips`, `ears`, `feet`, `arms` must always exist, even empty.

| Kinds | Extra nodes beyond body and eyes |
|---|---|
| puffcap, king, bramble, snowdrop, matryoshka (3 sizes) | cap, 2 feet |
| slime (3 sizes), kingslime | cap |
| cottonsheep | cap, 2 ears, 4 feet, tail |
| piglet | 2 ears, 4 feet, tail |
| jelly, jellykid | 2 ears, tail |
| puffbee | 2 wings |
| peekamole | cap, 2 feet, mound |
| stump | cap, 2 feet, 2 arms |
| flutterbook | tail |
| clockmouse | 2 ears, 2 feet, tail, key |
| clownsnuffle | cap, 2 ears, 4 feet, tail, honk cone |
| gumball | cap, 2 feet, balls |
| piejester | cap, 2 feet, 2 bells |
| tintock | cap, 2 feet, 2 arms |
| jackbox | 2 feet, crank, lid, spring, head (hard-coded heights, `funhouse.js:694-752`) |
| ticktock | cap, 2 feet, 2 arms, min, hour, pend, door, bird (hard-coded, `funhouse.js:441-522`) |
| mirage + clone | cap, 2 feet, 2 arms, fx parts; clone must look identical |

Hit spheres are constants in `TYPES` (`monsters.js:9-39`), world units, not scaled by the model. Keep each new silhouette within about 5% of the old bounds.

## Hero contract

- Joints: root, leg-left, leg-right, torso, arm-left, arm-right, head. Rest rotation 0 (arm rotation is overwritten, `characters.js:161`).
- Clips used: idle, walk, sprint, jump, fall, sit. The other 26 are unused.
- `prepare()` (`characters.js:12`) keeps only the base texture and drops colour, vertex colours and everything else.
- Hand offset (-0.27, -0.01, 0) in arm-right, shield (0.3, -0.02, 0) in arm-left, cowgirl hat and scarf offsets: all tuned to the Kenney meshes.
- Method: import the Kenney GLB (default bone settings; not FORTUNE, which rotates bones), replace the meshes, keep skeleton and clips.

## Export specification

| Topic | Rule |
|---|---|
| Units | Monsters and props: 1 Blender unit = 1 game unit, built at native size (before `rig.scale`, `models.js:347`). Heroes: Kenney size, about 0.7-0.8 tall (game multiplies by 2.4) |
| Facing | Front toward Blender **-Y**, Z up, `export_yup=True`; arrives as +Z forward |
| Origin | Models: ground centre. Animated nodes: the pivot above. Props: ground centre at (0,0,0), never offset vertices |
| Transforms | Rotation and scale applied on every node. No negative scale |
| Hierarchy | `root` and `body` are Empties; everything else is a mesh object with its origin on the pivot |
| Names | Object = `<file>__<piece>`; pieces are lowercase, `_L` / `_R`. **No dots** (`foot.L` arrives as `footL`) or `.001` suffixes. Heroes keep Kenney's hyphenated names |
| Materials | One per mesh. Opaque `solid`, see-through `alpha`. Loader swaps both for shared Lambert materials. No normal, roughness, metal or emission maps |
| Colour | Colour attribute `Color`, with painted gradients and baked ambient occlusion. Glow in a point vector attribute `_GLOW`. Grumpy tint mask in `_TINT` (1 = tint, 0 = keep) |
| UVs | None, for monsters or props: both use painted vertex colours. Heroes need UVs only if they keep a texture |
| Shading | Normals exported; hard edges marked in Blender |
| Rig | Monsters: rigid parts, no armature. Heroes only: skinned |
| Not allowed | Draco, meshopt, quantisation, tangents, cameras, lights, shape keys |
| Files | `assets/monsters/<kind>.glb`, `assets/props/<name>.glb`; keep `.blend` sources out of the published site or accept the size |

```python
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True,
    export_yup=True, export_apply=True, export_tangents=False,
    export_vertex_color='ACTIVE', export_attributes=True,
    export_animations=False, export_skins=False,      # both True for heroes; export_apply=False for heroes
    export_cameras=False, export_lights=False, export_extras=False)
```

## Pilot result (Puffcap, King Truffle)

Code: `src/sculpted.js` (loader, shared material, rig). Models: `tools/blender/puffcap.py` on top of `tools/blender/kit.py`;
run it inside Blender to rebuild `assets/monsters/*.glb`. To add a monster: write its script, add the file name to `FILES`,
and extend `makeSculpted` for parts Puffcap does not have (ears, arms, wings, tail, mound).

| 100 in view | Draw calls + shadow | Triangles incl. shadow | Median frame, M5 |
|---|---|---|---|
| Puffcaps, before | 917 + 377 | 706k | 2.9 ms |
| Puffcaps, after | 817 + 377 | 532k | 2.4 ms |
| Mixed grumpy crowd, before | 905 + 454 | 701k | 3.4 ms |
| Mixed grumpy crowd, after | 893 + 454 | 680k | 3.4 ms |

Lessons: keep `_GLOW` low (0.12) or cream washes out to white. The body does not receive shadows; the cap's shade is painted on,
which removed the jagged shadow edge across the face. 28 segments hide the cap's corners. The frown joins the body mesh for grumpy twins.

## Town result

Code: `src/props.js` (loader, one shared material, `prop`, `mushroom`, `bakeProps`). Models: `tools/blender/town.py`, one file `assets/props/town.glb` (310 KB).
Used in `map.js`, `scenery.js`, `creek.js`, `hollow.js` and `buildStations` in `main.js` (so the mansion's shops change too).
Positions and collision are untouched: the collision grid is identical to the original, with gates shut and open.

| 212 town views, average | Before | After |
|---|---|---|
| Draw calls + shadow | 285 + 129 | 198 + 62 |
| Triangles, colour pass | 125.6k | 107.9k |
| Triangles, colour + shadow | 179.4k | 158.2k |

- 4 of 212 town views are over the old triangle count, by at most 746 (0.8%), each with 16-152 fewer draw calls.
- **Mansion debt:** its shops use the new models, so it is over its old cost almost everywhere (269 of 272 views; triangles +2% on average, up to about +4,100 with shadows; draw calls slightly down on average). The shops are not culled behind walls. The average is within the tolerance, but leaves only about 2% for everything else in the mansion.
- Median frame on an M5 at five heavy spots, 3 rounds: 1.2-1.8 ms before, 1.1-1.7 ms after.
- Paid for by one instanced mesh per tree type (was 3-4 meshes) and 9-triangle grass tufts (was 27).
- Pieces whose name contains `trim` or `spots` throw no shadow. Parts painted with tint = 1 take the roof, cap, cloth or orb colour.

Testing: the test server must allow a long connection queue (`request_queue_size = 128`). Python's default of 5 drops script files, which looks like the game hanging at load.

## Code changes needed first

1. (done) Monster loader: preload before the first `newGame()`, clone per spawn, build the rig object, bypass `compact()`.
2. (done) In the loader: convert normalised Uint16 RGBA colours to float RGB, build the `glow` attribute, make the grumpy copy, set shadow flags by node.
3. (done) `pour()` (`optimize.js`) multiplies in painted vertex colours, so a painted shape can also use a game texture (see `fountain()` in `scenery.js`).
4. Clone every prop template before `bake()`: it removes meshes from the group it is given.
5. (done) Keep the procedural builder as fallback for any kind without a GLB, so assets land one at a time.
6. Leave `block()` / `prop()` calls, gate order, spawn order and `renderer.info.render.frame++` (`main.js:150`) untouched.

## Known traps

- `compact()` throws on missing UVs or unlit materials, turns skinned meshes static, drops meshes parented to meshes.
- `newGame()` disposes every geometry under `world`; commit c1a1b04 explains the invisible-mesh bug. Any new dispose path needs the same care.
- Objects added after map build are not in the fog-culling list (`map.js:354`, `mansion.js:836`).
- Off-centre grid stamps: a 2-wide footprint at an even coordinate shifts 1 unit negative. Match art to the current position.
- Player cap is 5, not 4 (`coop.js:13`). Slime splits, boss summons and Mirage clones go past the wave cap of 100.
- The camera can enter roofs and canopies above bullet height, so big props need clean insides or closed shells.

## Batch plan

One subagent per batch, **one batch at a time**: batches share `src/props.js`, `src/sculpted.js`, `kit.py`, `map.js`, `mansion.js` and Jason's single live Blender.
The coordinator updates the State column, and adds one short result note per batch under "Batch results".

Decided by Jason 2026-12-26: work through every batch without stopping for approval; he play tests both maps in full at the end.
Each batch is its own git commit, titled with the assets it introduced, e.g. "Batch 5: Bramblecap, Snuffle, Snowdrop and Stump town monsters".
Anything that would have needed his opinion goes under "For Jason's play test", with the choice made.

| # | Batch | Contents (code) | State |
|---|---|---|---|
| 1 | Town square and roads | fountain, Old Mill and turning blades, stone walls and battlements, torches and flames, banners, hay bales (`map.js` 160-190, `decorate()` in `scenery.js`), monster entrances: burrow / broken fence with 4 boards (`map.js` ~340, `batchEntrances`) | done |
| 2a | Town areas: graveyard, mine, pumpkins, pond | graveyard and lanterns, crystal mine, rails and cart, pumpkins and scarecrows, frosty pond and snowmen (`map.js`, `decorate()` in `scenery.js`) | done |
| 2b | Wheatfield and creek | `wheatfield.js` (windmill, sacks, bales, coop and hens, fence, swaying wheat); `creek.js` (water, bridges, rocks, frogs, reeds, small toadstools, lily pads) | done |
| 3 | Moonlit Hollow | `hollow.js`: moon well, caverns, orchard trees, forge, mineshaft, night market | done |
| 4 | Ground, sky, small scatter | `textures.js` (the pixel-noise look, used by both maps), ground tiles, water, clouds, mountains, flowers, pebbles, shards | done |
| 5 | Town monsters A | bramble, piglet, snowdrop, stump (+ grumpy). Extends `makeSculpted` with ears, arms, tail | done |
| 6 | Town monsters B | jelly, jellykid, slime ×3, kingslime, puffbee, peekamole (+ grumpy); their throwables: puddles, snowball, thorn, snow wall | done |
| 7 | Guns | all 14 in `makeGun()`: acorn, bramble, ironbark, thunder, longreach, bubble, honey, spark, drill, comet, popper (spinning `userData.key`), pinwheel, tripop, seltzer | done |
| 8 | Heroes | 5 classes, shield, arrow (see Hero contract). Upgrade approved by Jason 2026-12-26. Finish and check one hero first, then use it as the pattern for the other four | done |
| 9 | Mansion rooms A | walls, floors, stairs, gates, entrances, foyer, courtyard, library | done |
| 10 | Mansion rooms B | basement maze, Pendulum Shaft, Big Top, Bunker | done |
| 11 | Mansion monsters A | cottonsheep, clockmouse, clownsnuffle, matryoshka ×3, flutterbook (+ grumpy) | done |
| 12 | Mansion monsters B | gumball, piejester, jackbox, tintock (+ grumpy); their throwables (`lookMesh`, `funhouse.js` 50-75) | done |
| 13 | Mansion bosses | ticktock, mirage and its clone (+ grumpy) | done |
| 14 | Items and effects | drops and powerups (`main.js` ~275), `items.js`, `abilities.js`, `pranks.js`, `fx.js`, rockets | done |
| 15 | Final sweep | anything still old-looking, consistency, both maps, full gate, file sizes, README credits | done |
| 16 | Guide for future sessions | `CLAUDE.md`, `docs/blender-guide.md`, starter scripts, trial by a fresh agent; see "Batch 16 plan" | done |

## Coordinator notes

How Jason wants it run (his brief of 2026-12-26):
- All 15 batches (batch 16 was added at his request on 2026-12-27) without stopping for approval. One subagent per batch, one at a time, in ledger order; he explicitly asked for these subagents.
- The coordinator looks at the pictures, reruns the key checks, reads the diff, sends weak work back to the same subagent, and alone edits this ledger and commits. One commit per batch, "Batch N: assets", with where they appear and old and new cost. Only this work's files. No push, merge or pull request.
- Unclear: take the option closest to the original and note it under "For Jason's play test". After a few honest attempts keep the old look, record why, and come back in batch 15. A 2-3 line plain note to him after each batch.
- Work only in the Blender scene "Shroom Rush"; never touch or save his scene "Scene". Use his live Blender: whether a separate windowless one is allowed was asked and not answered.
- No personal or project details in requests to outside services. Say plainly that slower computers, other browsers and live co-op are untested.
- Commands quick, independent parts in parallel, no skipped checks. Never two bench runs of one side at once, also not while a subagent is testing. Timing runs alone.

Finish line: every batch committed, 16 included, batch 15 has swept both maps, all checks and frame times pass on the final version (repeat the town timing on a quiet Mac). Then give him: a short summary with before and after numbers per map; a play-test checklist per map (what is new, where, which wave or area, quick ways to late waves with Dev mode in README.md); everything under "For Jason's play test"; the list of commits.

Working files during the upgrade, temporary; the useful ones are now in `tools/bench`: `briefs/common.md` (every subagent), `briefs/monsters.md` (every monster batch), one `briefs/batchN.md` each (all written); `verify.sh` (tour on both maps and play on old, new and miss, in parallel), `timing.sh town|mansion`, `sheet.sh out.png columns width pictures...`, `monsters.sh kind,kind` (kinds, check, stomp on both sides, then crowd timing in the mansion).

## Batch 16 plan: guide for future sessions

Asked for by Jason 2026-12-27: every future agent or session draws this game's assets in Blender, in the chibi style, and starts with what this upgrade taught us.
Written last, so it describes the finished code. Checked against the code, not copied from memory.

1. **`CLAUDE.md`** in the repo root (there is none today), under 40 lines, because it is loaded in every session. It holds the rules only:
   - Any new or changed visible object, character, gun or prop is modelled in Blender through a script in `tools/blender/`. No new shapes from three.js primitives, except the missing-file fallback and the see-through or particle effects the guide lists.
   - Read `docs/blender-guide.md` before making or changing an asset, and copy the nearest existing script.
   - Never touch or save Jason's own Blender scene. Never change collision, spawn order or seeded random calls for looks.
   - Compare old and new with `tools/bench` before calling an asset done.
2. **`docs/blender-guide.md`**, one page per topic, short:
   - *Style:* proportions, eyes, cheeks, painted light and shade, palette, glow; three pictures of finished assets as the reference.
   - *Set-up:* Blender version, MCP add-on (connect it again after a restart), scene "Shroom Rush", how to run a script, how to look at the result.
   - *Recipes,* one each: monster, still prop, moving prop, repeated prop, gun, hero, hazard or effect. Which script to copy, which `kit.py` helpers to use, names, pivots, loader entry, fallback.
   - *Limits:* triangles, meshes, shadows and file size per kind of asset; what costs most (separate meshes, shadow casters, pieces far from their map block).
   - *Traps:* every trap from this ledger and the batch reports, each as sign, cause and fix. First of all: a malformed face crashes Blender itself, so never bypass the check in `kit.build()`.
   - *Working fast:* measure the old shape first; build by script, never by hand; small steps; look early in the real game, not only in Blender; two or three contact sheets instead of many pictures; bench sides in parallel, never two runs of one side, timing alone; three runs before believing a single mansion view; one asset family per session or subagent.
   - *Checks:* which bench page for which asset, and what must be equal.
3. **Starter files:** a small commented template script for a monster and one for a prop, and the contact-sheet and recheck scripts moved from the temporary folder into `tools/bench/`. Merge the useful parts of the temporary briefs (`common.md`, `monsters.md`) into the guide.
4. **Trial:** a fresh subagent that sees only `CLAUDE.md` and the guide makes one small new prop and one simple monster outside the game's rosters. Whatever it stumbles over is fixed in the guide; the trial assets are not kept.
5. This ledger stays as history, with a line at the top that points to the guide. The memory note points there too.

Until then, every batch report's "notes and traps" goes into its result note below, so nothing is lost.

## Batch results

Branch `graphics-upgrade`, one commit per batch. Room against the original at the start of batch 1, average per view, colour / colour + shadow triangles: town 17.7k / 21.2k, mansion -1.0k / -1.6k (already over).
Town room is shared out as: batch 1 4k / 5k, batch 2 5k / 6k, batch 3 3k / 4k, batch 4 2k / 2k, rest for guns, heroes and items.

**Batch 1, done.** `tools/blender/square.py` -> `assets/props/square.glb` (222 KB). Town average 285 + 129 -> 183 + 52 draw calls, 125.6k -> 111.4k colour and 179.4k -> 156.2k colour + shadow triangles; no view over 4%. Mansion unchanged (its burrows and fountain still have the old look).
Frame times, M5 in normal use (noisy, load about 10), median of 3 rounds at 5 spots: old 5.8 / 4.4 / 4.5 / 4.5 / 5.5 ms, new 5.3 / 4.1 / 4.1 / 4.6 / 5.3 ms. Repeat on a quiet machine in batch 15.
For later: `fountain(g, x, y, z)` in `scenery.js` is ready for the mansion courtyard (batch 9). `batchEntrances(scene, spawns, g)` also bakes `g` and splits boards per block; the mansion still calls it without `g`. Grass tufts poke up inside open burrows: batch 4 should hide those without changing the random calls.

**Batch 2a, done.** `tools/blender/areas.py` -> `assets/props/areas.glb` (184 KB). Town average now 182 + 49 draw calls, 111.8k colour and 157.3k colour + shadow triangles; no view over 4%. Mansion unchanged.
For later: batch 3 can reuse `crystals` (colour), `sleeper_trim`, `rail_trim` (1 unit long, set `scale.x`), `cart` + `cart_trim` + `cart_ore` (rails 1.1 apart, the Hollow's are 1.0), `lantern` + `lantern_trim`. `runWater(mesh, scale)` in `scenery.js` puts the scrolling water on any painted piece. `Part.move()` in `kit.py` turns or shifts what was just added.
Baked scenery is now hidden in the fog by its real extent, not by its whole 40-unit block (`bakeProps`, `cullBlocks`). The square's trim is baked on its own (`map.js`).
Trap: a piece far from a block's other pieces enlarges the merged mesh, so heavy neighbours are drawn in more views. If one view jumps in cost, look there first.
Batch 4: old pebbles, flowers and shards now stand out, and some pebbles poke through the pond.

**Batch 2b, done.** `tools/blender/fields.py` -> `assets/props/fields.glb` (240 KB, over its 180 KB target, accepted: far below the 6 MB total). Town average now 160 + 42 draw calls, 111.7k colour and 158.1k colour + shadow triangles; no view over 4%, but [40, -45, heading 0] sits just under it. Mansion unchanged.
For later: `softDots(material)` in `props.js` makes any points round (batch 4: the square motes in `decorate()`). An area's trim in its own group with its own `bake()` keeps neighbours from being drawn needlessly. Reusable: `blades`, `bales` + `bales_trim`, `sacks` + `sacks_trim`, `fence_post`, `fence_rail`, `rock` + `rock_trim`.

**Batch 3, done.** `tools/blender/hollow.py` -> `assets/props/hollow.glb` (263 KB, accepted). Town average 161 + 41 draw calls, 111.8k colour and 157.8k colour + shadow triangles; no view over 4%. Hollow alone (412 views, measured by the subagent): 232 + 86 -> 133 + 38 draw calls, 96.1k / 144.3k -> 79.9k / 116.1k triangles. Mansion unchanged.
Views closest to the limit: [40, -45, heading 0] +4.0%, [-24, -100, heading 3] +3.9%, [-113.5, -88, heading 0] +3.9%.
For later: `corner()` in `hollow.js` gives each part of an area its own group and `bake()`; keep a group inside one 40-unit block, or its draw calls double. After `runWater()` turn the water mesh to match its bank. Reusable: `paperlamp_trim` (colour), `hanglamp_trim`, `crates`, `barrel` (+ `_trim`), `orepile`, `glowcaps_trim` (colour), `potions_trim`, `fruits_trim`, `shrooms_trim`, `tube()` in `hollow.py`.
Batch 4: the Hollow's trees and tufts are daytime green at night; the clouds are one 4,480-triangle mesh drawn in every view, so there is room to win.

**Batch 4, done.** `src/textures.js` rewritten as painted patterns, still drawn in code; `tools/blender/nature.py` -> `assets/props/nature.glb` (11 KB). Town average 129 + 41 draw calls, 109.4k colour and 155.4k colour + shadow triangles; no view over 4% (tightest now [40, -45, heading 0] +2.2%). Mansion level at 312 + 130, 53.0k / 88.4k.
Frame times on an M5, 3 rounds: town old 1.7 / 1.2 / 1.2 / 1.2 / 1.6 ms, new 1.4 / 1.0 / 1.0 / 1.1 / 1.3 (subagent); mansion level at about 1.8-2.2 on both sides (coordinator). First mansion load is about 0.1 s longer, town start 0.15-0.2 s (estimate, M5); slow machines take longer.
For later: town ground is one shared material (`groundPaint` in `map.js`). A new ground colour must be added to `GROUND`, or it becomes dirt; the order of `SURFACES` decides which grows over which; no one-tile-wide strips. `moonlit(color, z)` in `scenery.js` is the night tint. `bare` in `map.js` lists round spots where no scatter grows. `SPAWNS` and `STATIONS` are constants at the top of `map.js`.
Batch 9: the mansion courtyard still has straight path edges and ball-shaped flowers (`flower_trim` takes a colour, `pebble0_trim`, `pebble1_trim`); its fountain rim and plant pots show squeezed stones.

**Batch 5, done.** `tools/blender/town_monsters_a.py` -> `assets/monsters/{bramble,piglet,snowdrop,stump}.glb` (111-119 KB each). They appear in the town waves. Triangles, plain: 4,325 / 5,206 / 4,844 / 4,368 -> 2,910 / 2,819 / 2,906 / 2,926; meshes 8 / 11 / 8 / 10 -> 6 / 10 / 6 / 8; shadow meshes unchanged.
Mixed town crowd of 100 with scenery: 905 + 454 -> 712 + 329 draw calls, 536k -> 434k colour and 701k -> 652k colour + shadow triangles. Shadow triangles alone rose, 164k -> 218k: a simpler shadow shape is the place to save in batch 15. Snuffle has 10 meshes (grumpy 9), over the limit of 8 but under its original 11, accepted: feet, ears and tail all move. Map averages unchanged. Frame times not measured for this batch.
Mansion, three runs per side: large draw-call jumps in single views do not repeat. Clearly over in every run are only [13, 112], [-1, 112] and [41, 112], heading 2, each +4.1% colour triangles, from before this batch. Batch 10 should bring them down.
For later: `makeSculpted` builds the parts a file has, by name: `cap`, `ear_R/L`, `arm_R/L`, `tail`, `foot_R/L` or `foot_FR/BR/FL/BL`; `lips`, `mouth_ko`, `frown` optional. Not covered yet: wings, mound, see-through bodies, funhouse extras. In `kit.py`: `face()`, `foot()`, `rig()`, `save_monster()`, `Part.tube()`; `leaf()` and `sprout()` are in `town_monsters_a.py`.
Traps: pink blush turns mauve on orange or brown skin (pass a redder `blush`); call `face()` before adding a snout, or pass `skin=`; white bodies need glow of about 0.03 and blue shading; parts that were pure white stay white on grumpy twins (`tint=0`); in a custom bench page read `g.monsters` after `newGame()`.

**Batch 6, done.** `tools/blender/town_monsters_b.py` -> `assets/monsters/{jelly,slime,kingslime,puffbee,peekamole}.glb` (72-135 KB) and `assets/props/hazards.glb` (90 KB); `src/hazards.js` draws puddles, bomb marks, warning rings, snowballs, thorns and snow walls for host and guest. They appear in the town waves; grumpy Cottonsheep's patch and the smallest doll's confetti bomb in the mansion use the same shapes.
Triangles, plain: jelly 3,840 -> 1,748, slimes 4,154 -> 1,579, King Slime 5,042 -> 3,468, Puffbee 4,192 -> 1,861, Peekamole 4,902 -> 2,434; meshes 9 / 7 / 7 / 6 / 6 -> 6 / 4 / 4 / 5 / 6. The stomp ring went from 28 shadow-casting meshes to one without a shadow.
Mixed town crowd of 100 with scenery, against the original: 905 + 454 -> 635 + 307 draw calls, 536k -> 332k colour and 701k -> 570k colour + shadow triangles; shadow alone 164k -> 238k. Map averages unchanged.
Frame times with 100 grumpy town monsters in view, M5 in normal use, 3 alternating rounds, median per frame: mixed 3.2 / 5.4 / 5.1 ms old, 3.8 / 3.6 / 3.5 ms new; the old side is noisy, but the new one is lower in every round but the first. Includes batch 5's Bramblecap: 2.9 / 5.4 / 4.1 -> 2.7 / 2.9 / 2.8.
For later: `part.alpha` below 1 (set before adding shapes) makes a piece see-through with one shared material; `patch(alpha=...)` fades highlights; add inner shapes first. The loader also builds `wing_R/L` and `mound`; kinds that share a file go in `SIZES` (`sculpted.js`), as the matryoshkas should. `poolMesh(material)` and `warnRing(radius)` in `hazards.js`; make a new puddle colour with `pool()` there, or guests see the old blob.
Batch 15, shadows: idea, not tried: in `onBeforeShadow` / `onAfterShadow` narrow the draw range to a low-poly copy stored at the end of the same mesh.
Traps: opaque parts behind a see-through body show through it; do not rewrite a shared bench page while another side is running it.
Not triggered in play yet: the two mansion hazards above. Batch 11 must check them.

**Batch 7, done.** `tools/blender/guns.py` -> `assets/props/guns.glb` (232 KB, over its 200 KB target, accepted). All 14 guns, in every hero's hand, on the shop counters of both maps and on the class cards. One mesh each (popper two, for its key) instead of 3-14; 314-599 triangles each instead of 42-620.
Town average now 108 + 39 draw calls, 108.2k colour and 154.3k colour + shadow triangles; no view over 4%. Mansion 296 + 128, 52.6k / 88.1k (+1.3% / +1.6%).
Shops beyond the fog are no longer drawn, counter guns throw a shadow only within 20 units, and the three maze shops (`maze: true` in `mansion.js`) are not drawn from higher floors (`render()` in `main.js`).
**Open, for batches 9 and 10:** 15 single mansion views are over 4% in triangles in all of three runs, up to +5.8% at [41, 8, heading 1], because shops and guns are drawn through walls. Hide what no one can see, room by room.
For later: grip at the origin, barrel along +z. `tools/bench/pages/guns.js` shows every gun in the hand and on a counter. Helpers in `guns.py`: `spin`, `loft`, `band`, `bore`, `star`, `leaf`, `grip`, `knobbly`. The muzzle flash starts 0.6 in front of the hand for every gun, halfway along the long barrels, as it always did (batch 14).
Traps: a `bend` that scales the whole point also moves it along the axis; `lathe` can turn a hollow cone inside out, use a flat `bore` plate; rings round a barrel need as many sides as the barrel.

**Batch 8, done.** `tools/blender/heroes.py` -> `assets/characters/hero-{guard,ranger,mage,rogue,tinker,shield,arrow}.glb` (596 KB together). In play on both maps, on the class cards and for co-op copies. Skeletons and the six used clips are still Kenney's; Kenney's own models are the fallback per file and are only downloaded then.
One mesh each instead of 2 (Quickfinger 9). Triangles: guard 780 -> 2,014 (14 over budget, accepted), ranger 749 -> 1,941, mage 926 -> 1,949, rogue 974 -> 1,993, tinker 870 -> 1,985, shield 160 -> 266, arrow 58 -> 34; the same again in the shadow pass.
**The tour hides the hero**, so its averages miss this: each hero in view adds about 1.0-1.2k triangles per pass and saves a draw call per pass (Quickfinger 8 + 6). In the mansion that is another 2% colour, and more with shadows: batches 9 and 10 must make room for it. Frame times not measured for this batch.
Known: Thornguard is about 18% wider than before (helmet hinges, cape), hit areas untouched. Arrowleaf's arrows touch the hair while sprinting. Boots leave the floor by 2-5 cm at the top of a step.
For later: `on(joint)` in `heroes.py` ties shapes to one bone or a mix; `grid`, `shell`, `blob`, `star`, `spike`, `weld` there are reusable. `heroPaint` in `sculpted.js` is for models with open undersides. The Shadow Dash decoy is still the old purple shape (batch 14).
Traps: import and export clips at 30 fps; delete the actions after each hero, or the next gets `.001` names; `bpy.data.actions` is a new object on every access; rims that turn inwards must be oriented as one skin (`grid`); crisp colour borders need two rows of points almost on top of each other; in the bench dispose of a sitting player before drawing class cards.

**Batch 9, done.** `tools/blender/mansion_a.py` -> `assets/props/mansion_a.glb` (about 258 KB, accepted), plus `src/mansion-paint.js` (painted pictures), `src/mansion-shell.js` (floors, walls, ceilings, stairs, gates of the whole house; furniture of foyer, courtyard and library) and `src/mansion-sight.js` (which part of the house is in view from which). The furniture of basement, shaft, Big Top and bunker is still old: batch 10.
Mansion average 316 + 133 -> 146 + 67 draw calls, 52.0k -> 35.9k colour and 86.8k -> 50.9k colour + shadow triangles; no tour view over 4% in any run, which closes the item left open after batch 7. That leaves about 16k colour and 36k colour + shadow triangles of room, heroes included. Town unchanged.
**Open, for batch 10: the tour never stands inside the Big Top.** Measured there separately (360 views, one run per side, subagent): 267 + 155 -> 154 + 124 draw calls, 46.3k -> 39.1k colour and 84.3k -> 62.9k colour + shadow triangles, but 13 views are over 4% in colour triangles, worst [-59, -43, heading 2] 12.1k -> 14.8k (+22.6%). From inside the Big Top nothing is hidden, because checks kept finding small gaps to look through.
Frame times, M5 in normal use, 3 alternating rounds, 4 headings at (0, 36), median per frame: old 4.1-5.7 ms, new 2.8-4.2, lower at every heading in every round (before the last small fixes: menu wall, sight table, Big Top). First mansion start 218 ms against 88 (subagent), because the pictures are painted once.
For later: put props into `rooms[n]` (1 basement, 4 shaft, 5 Big Top, 6 bunker): they are baked and hidden with the room. Floors and walls belong in `userData.shell`, or `bake()` ruins their pictures. Reusable: `joined()` for one-mesh objects, `clockParts`, `gateParts`, `railTop`, `painted(kind, color)`.
When floors, walls or ceilings move: run `sight` with `rays=3e8`, `tools/bench/sight.py <workdir> fresh`, then `views=6000` with several seeds (also `open=0`), each followed by `sight.py`, until nothing is new. The table is tested by sampling, not proven.
Traps: piece names are shared by all prop files, and a second one silently replaces the first (check for duplicates, compare town rows with the last commit). Collision `prop()` and `rnd()` calls are shared by both looks: keep their order. Something seen only from inside can float when the menu looks in from outside: look at the menu picture too.

**Batch 10, done.** `tools/blender/mansion_b.py` -> `assets/props/mansion_b.glb` (212 KB, 30 pieces), placed by `src/mansion-rooms.js`: furniture of Basement, Pendulum Shaft, Big Top and Bunker.
Mansion average, against the original: 316 + 133 -> 97 + 46 draw calls, 52.0k -> 33.9k colour and 86.7k -> 47.6k colour + shadow triangles; no tour view over 4%. Town unchanged.
Inside each room (2,116 views at step 5, one run per side, subagent), colour + shadow triangles: Basement 89.8k -> 40.5k, Shaft 81.4k -> 44.3k, Big Top 81.5k -> 25.0k, Bunker 58.2k -> 26.1k; no view over 4%. A finer grid (3,228 views) has one: Big Top [-61, -47, heading 2] 8,984 -> 9,642 colour triangles, accepted because it is a cheap view. This closes the item open after batch 9.
Frame times, M5 fairly quiet, 3 alternating rounds, 4 headings at (0, 36), median per frame: old 1.4-1.5 ms, new 0.9-1.1.
Compared as numbers by the subagent, same at the same clock time: pendulums, spring pads, bob hits, a pad jump. Wall gears turn at the same speed but start at another angle in each run, for looks only.
Hiding is not perfectly clean: in the last picture tests 1-4 of 6,000 random views still differed, nearly all by 1-9 pixels of 480 x 270, once by 105 where the camera ends up under the Big Top stairs and looks out of the house, as in the original.
For later: `near(o, x, z, r)` in `mansion.js` hides a moving thing by its own spot. The tour page takes `?rooms=bigtop,shaft&step=6` and `?now=1.7e12`. Unlit or thin outer walls facing the sun leak a line of light along the floor: add a second skin 0.2 behind.

**Batch 11, done.** `tools/blender/mansion_monsters_a.py` -> `assets/monsters/{cottonsheep,clockmouse,clownsnuffle,matryoshka,flutterbook}.glb` (108-161 KB). They appear in the mansion waves.
Triangles, plain: 6,724 / 4,898 / 7,918 / 5,967 / 3,142 -> 2,986 / 2,795 / 2,902 / 2,887 / 2,262; meshes 12 / 10 / 13 / 7 / 5 -> 11 / 9 / 11 / 6 / 4 (grumpy 10 / 8 / 10 / 5 / 3), over the limit of 8 for three kinds but under their originals, accepted: legs, ears, tail and key all move. Grumpy sheep 3,042, accepted. The honk cone adds 816 triangles for 0.35 s.
Mansion crowd of 100 grumpy, all mansion kinds, scenery included: 1,227 + 472 -> 910 + 330 draw calls, 635k -> 450k colour and 825k -> 548k colour + shadow triangles; shadow alone 190k -> 97k.
Frame times, 100 grumpy monsters of these five kinds, M5 quiet, 3 alternating rounds, median: 4.0 / 4.0 / 4.1 -> 2.5 / 2.6 / 2.5 ms; every kind faster in every round.
The two mansion hazards open since batch 6 (sticky patch, confetti bomb) were triggered by the subagent, same as the original. The patch got denser (opacity 0.6 -> 0.8) to show on the red carpet.
For later: a closed simple shape called `shadow` in a monster file becomes its shadow at no draw call (`castSimple` in `sculpted.js`; underside 0.15 above the ground). **Batch 15: give the town monsters one**, their crowd still draws 239k shadow triangles against 164k. `DOLL_PAINT` dyes colour one file several ways. `rig.fun` is filled from pieces called `key` and `cone`. Helpers in the script: `cloud`, `slab`, `flower`, `join`.
Traps: `face()` fails if the forehead is too narrow for grumpy brows; four-sided patches sink into curves; `ball` and `lathe` need a paint function. **Guest tests need `?local` in the outer page too**, or the page contacts the public co-op server: this happened once, with a random room code and no project or personal details, and the connection failed.

**Batch 12, done.** `tools/blender/mansion_monsters_b.py` -> `assets/monsters/{gumball,piejester,jackbox,tintock}.glb` (127-158 KB) and `assets/props/shots.glb` (27 KB: gumballs, planes, pie, peck, shard, cork). They appear in the mansion waves.
Triangles, plain: 6,548 / 6,572 / 3,648 / 5,444 -> 2,912 / 2,890 / 2,216 / 2,784; meshes 9 / 13 / 8 / 10 -> 8 / 8 / 7 / 8. An open Jackbox has 3,785 (6,690 before) for its 3 seconds, accepted. Shots are one mesh each, 10-256 triangles.
Mansion crowd of 100 grumpy, all mansion kinds, scenery included, against the original: 1,227 + 473 -> 822 + 297 draw calls, 635k -> 328k colour and 825k -> 387k colour + shadow triangles; shadow alone 190k -> 59k.
Frame times, 100 grumpy monsters of these four kinds, M5, 3 alternating rounds, median: 4.0 -> 2.4 ms in every round; every kind faster in every round.
Fixed on the way: the host drew homing planes cream while guests saw them reddish. Both now see red and yellow wings while a plane chases, cream and blue once it stops. Speed, damage and aim unchanged.
For later: any piece can have its own simple shadow, `<piece>_shadow`. Pieces called `balls`, `lid`, `crank`, `spring`, `head`, `glass`, `bell_R/L` are picked up by the loader. Helpers: `globe80`, `dart`, `star`, `pie`, `ribbon`, `boxy`, `metal`, `cloth`.
Traps: flat shapes vanish when seen head-on (planes are closed wedges with raised wings); mark what must stay white on grumpy twins `tint=0`.

**Batch 13, done.** `tools/blender/mansion_bosses.py` -> `assets/monsters/{ticktock,mirage}.glb` (204 / 231 KB; Mirage's clone uses the same file) and `assets/props/bossfx.glb` (28 KB: clock hands, chime ring, mirror shine). Boss waves of the mansion. All monsters of both maps are now sculpted.
Triangles, plain: Ticktock 5,491 -> 4,188, Mirage 10,422 -> 6,300, clone 10,398 -> 6,276; meshes 14 / 10 / 9 -> 13 / 9 / 8. One rise: colour triangles during Ticktock's 3.6 s chime, 5,699 -> 5,916 (painted ring edges); with shadows it is lower.
Frame times, M5: whole fights, median, 1.5-1.7 -> 1.0-1.1 ms (subagent); 100 bosses in view 4.7-4.9 -> 3.0-3.1 ms, every kind faster in every round (coordinator).
Fights replayed by the subagent with the same random numbers: attacks, positions, hits and timing identical frame by frame, with and without the Blender files. Mirage and clone: 0 pixels differ over 9 poses x 4 directions once her round floor shadow is off; that shadow is her "tell" in the original and stays. The old game leaked 33 shapes per round of fights, the new one none.
Kept from the original: chime rings hurt up to 0.5 outside their middle line but are drawn only to 0.3.
For later: `chimeRing()` in `hazards.js` is one shared ring of constant width for any radius (set `scale`). `face()` can draw on a plate held in front of a dial. Helpers: `facing`, `shape`, `star`, `heart`, `curl`.
Traps: slanted light painted into a round grid turns blotchy, lay strips on it; a patch with one ring of points sinks into a curved body, use two; three.js uses `Math.random` for ids, so seeded comparisons must filter that.

**Batch 14, done.** `tools/blender/items.py` -> `assets/props/items.glb` (207 KB, twice its target, accepted: 34 pieces), built by `src/effects.js`. Drops, items, all five abilities, pranks, bullets, flashes, flying bits, on both maps. The bench page `items` shows and measures them (`do=cost,use,drops,items,abilities,pranks,fx,floors`).
Many effects at once (20 drops, all bits, 30 poofs, 10 shots, 5 rockets, one ability; subagent): town 1.6 -> 1.3 ms, 692 -> 371 draw calls, 229k -> 206k triangles; mansion 1.8-1.9 -> 1.3 ms, about 850 -> 409 draw calls, 182k -> 131k. Single pieces that got dearer: gift boxes 172-194 triangles (over the 150 aimed for), turret 140 -> 511, decoy 2,588 -> 3,359, tracer 12 -> 15; accepted.
Damage of Rain of Arrows and the turret differed in a single seeded run. Over 250 seeds per side it is the same (837 +- 4 against 843 +- 4, 669 +- 8 against 674 +- 8): three.js draws from `Math.random` for its ids, so single seeded runs of two versions cannot be compared.
Changed beyond looks: co-op guests now see the real drops with label, spin and blinking (they saw plain coloured blobs), for which the host sends one more number per drop; frost nova, arrow rain, decoy, turret and flying bits are drawn on the floor they happen on (in raised or sunken mansion rooms they were hidden or misplaced), what they hit is unchanged; the muzzle flash sits at the end of the barrel, shots start where they did.
Still code-built: labels. Teammates still do not see bombs in flight, decoys, turrets or arrow rain, as in the original. Batch 15: the Rubber Band Fizz band in `monsters.js` is still a stretched box.
Traps: `createFx` runs before the prop files load, so sculpted bits are put on in `fx.clear()`; end an effect with `discard(material)` from `effects.js`, never by disposing a whole object.

**Batch 15, done.** Final state of the art, all against the original:

| | Town | Mansion |
|---|---|---|
| Draw calls per view, colour + shadow | 285 + 129 -> 108 + 39 | 316 + 133 -> 97 + 46 |
| Triangles per view, colour | 125.6k -> 108.2k | 52.0k -> 33.9k |
| Triangles per view, with shadows | 179.4k -> 154.3k | 86.7k -> 47.5k |
| Views over 4% in all of three tour runs | 0 of 212 | 0 of 272 |
| Crowd of 100, draw calls | 905 + 454 -> 628 + 302 | 1,242 + 477 -> 822 + 298 |
| Crowd of 100, triangles with shadows | 701k -> 414k | 826k -> 388k |
| Frame time, scenery, median | 1.2-1.8 -> 1.0-1.4 ms | 1.3-1.5 -> 0.9-1.0 ms |
| Frame time, 100 monsters in view, median | 3.4 -> 2.3-2.4 ms | 4.0-4.3 -> 2.6-2.7 ms |

Frame times by the coordinator on an M5 in light use, 3 alternating rounds, 5 spots in town, 4 headings in the mansion; the new side was faster at every spot in every round.
Fixed in the sweep: the mansion crashed when only `nature.glb` was missing; the 11 older town monster files got simple shadow shapes (town crowd shadow 239k -> 80k triangles, 164k in the original); the Rubber Band Fizz band is painted (`fizz_band` in `items.glb`); README credits. `tools/bench/names.py` checks for duplicate piece names (261, none twice).
Checked by the subagent on the final state: all pages on old, new and miss; all 42 asset files rebuilt byte-identical; 42 runs with one file missing each; host and guest in one browser. New downloads 5.81 MB (limit 6).
Known and accepted: three of 3,996 views inside the Big Top are over 4% in colour triangles, worst +7.3% at [-61, -47, heading 2]; with shadows all three are at least 24% cheaper than the original.
Still code-built, on purpose: sky, mountains, stars, motes, smoke, painted floors, walls and ceilings, window glass, labels, damage numbers, chime rings, and the simple look used when a file is missing.
Traps: removing all files at once hides bugs, remove one at a time; shadow shapes need a hollowed underside and the same colour format as the piece they join; coarse camera grids miss single costly views (`rooms=<area>&step=2`); in test pages `render()` alone moves neither monsters nor co-op, call `step()`.

**Batch 16, done.** `CLAUDE.md` (rules, loaded in every session), `docs/blender-guide.md` (ten steps, style, recipes, limits, traps, checks), three style pictures, `tools/blender/run.py` and two template scripts, `tools/bench/recheck.sh`, `missing.sh`, `timing.sh`, `sheet.sh` and five more test pages. `kit.py` now refuses to build in any other scene than "Shroom Rush".
Trial: a fresh agent with only `CLAUDE.md` and the guide built a signpost (865 triangles) and a teapot monster (2,925) in a separate copy of the repo, both as good as their neighbours, without a Blender error. What it stumbled over is corrected: where and when to place a new solid prop, the last-commit comparison, `TYPES` explained, `pieces` with `kinds=`, clearer collision lines in `recheck.sh`. The trial assets were not kept.
Overtaken statements in this file: the export section (materials are shared, no UVs), heroes are one painted mesh, no shared atlas was made, pine and oak have 66 and 70 triangles.

## For Jason's play test

(choices made on his behalf, compromises, anything left in the old look, and spots worth a close look)

- Batch 1: hay bales are now round straw rolls lying on their side (they were upright drums); same place, size and collision. The fountain gained a small dish and four falling streams. The mill has doors and lit windows, for looks only.
- Batch 2a: some headstones and pumpkins have small happy sleeping faces, which is new. Snowmen now look at the pond (they all faced one way) and have scarves and twig arms. The ore cart has wheels. One smiling pumpkin sits inside the Longreach gun stand at (42, -42); that overlap was in the original too.
- Batch 2b: the creek now flows along its bed all the way round (it ran crosswise on two of three stretches). Frogs are slightly larger so their faces read. Hens and frogs stand still, as they always did. Fireflies are round.
- Batch 3: the moon over the well has a sleeping face, and the well has two gold-ringed horns. Glowing toadstools in the caverns, stall lamps and the lanterns under the market mushroom are additions. All three mine carts carry the same cyan and violet crystals (one was violet only).
- Batch 4: Pumpkin Patch and Wheatfield have ploughed rows; creek banks are grass (they used the dirt pattern). Paths have ragged grassy edges. Faint stars fade in over the Hollow, and its trees and grass are moonlit. The trees hiding the Hollow gate keep their daytime green.
- Batch 5: Bramblecap has five or six extra small thorns, and laughs like King Truffle, as does Snowdrop (both had a tiny "o" mouth). Snuffle's cheeks sit beside its snout and its hooves are darker. Snowdrop has a striped woolly hat, ice buttons, mitten thumbs and a cream stripe in the scarf. Stump has tree rings, a knot on its back, rounded roots and leafy hands.
- Batch 6: slimes are a flowing bell with a wavy hem (they were a dome on a flat ring); they and King Slime laugh and have painted bubbles, and King Slime's crown has a red lining. Jellybun has two small paws and is a little less see-through. Puffbee has little feet and two-lobed wings. Peekamole has claws, a stubby tail and a small smile, and its daisy pokes out of the moving mound, so it is easier to spot. Bomb marks have a yellow rim and wedges, puddles a shiny rim at their true edge, thorns are spiky burrs.
- Batch 7: the Bubble Blaster's tank and the seltzer bottle are painted, opaque glass (they were see-through). The Honey Cannon's ball is a dripping beehive, the Acorn Pistol is a real acorn, the Pinwheel Barrage has paper sails (it does not spin, as before), the popper's key is a brass butterfly. The seltzer still floats a little above its counter, as in the original.
- Batch 8: Thornguard's eyes show through a gold-framed visor (it was an empty dark slot), with a short blue cape, thorned shoulders and a gold star. Arrowleaf has a quiver, a leafy collar and a leaf in the hair. Starcaller smiles slightly (it was a frown), with a night-blue collar and a star on the back. Quickfinger has two pigtails instead of a wide bob. Tinker's face is a dark screen with glowing eyes, with a copper boiler and a spanner on the back. The shield is blue with gold thorns. Heroes no longer darken in the shade of buildings, like the new monsters.
- Batch 9: ghost and lollipop wallpaper with icing along the top, a swirl-lollipop ceiling and a heart-and-star carpet in the foyer; a moon-and-star ceiling, ghosts, mushrooms and candles between the books in the library. The courtyard walls are cream plaster with roses, also where the red tent wall used to reach the grass, and its cobbled path is a round ring. Gates have a heart-shaped lock. A wall now closes the empty opening above each cellar stair. Painted walls are thin, so the camera keeps 0.36 off them: try aiming with your back to a wall. From a few spots pale emptiness still shows over low walls, as in the original. Rooms out of sight are not drawn: watch for anything popping in at doors and stairs.
- Batch 10: Basement: mushroom lanterns hang on up to two sides of every other maze pillar (the old glowing balls were buried inside the pillars). Shaft: the window has bars and a scalloped beam; the bob is a round clock case of the same size. Big Top: spotlight beams hang from stage lamps and widen downwards (the old cones were widest at the ceiling), entrances are trap doors and tent flaps, landings have a fringe; pad posts have cut corners while their collision stays square; the camera keeps off landing edges and open stairs. Bunker: the walls are earth with stones (they looked like planks), with fruit and potions on three crates and glowing mushrooms by the boulders: is it bright enough?
- Batch 11: Clockmouse has a small clock on its tummy (it was two loose hands), whiskers and a curly tail. Clownsnuffle has clown make-up, a striped hat and a pleated ruff; its honk cone is round with bright rings and denser: clear enough, and not too much? The dolls wear a headscarf with brown hair and painted flowers, and are about 8% narrower. Flutterbook's loose pages reach 0.51 behind it (they reached 0.15) with an unchanged hit area, so shots at the page tips from the side can miss. The sheep has a candy-floss tuft and drooping ears.
- Batch 12: Gumball's sweet chute is on its back (under the mouth it read as a second mouth). Piejester has blue diamonds, coloured sleeves and floppy horns. Jackbox has gold stars, a pink lid lining and a friendlier clown head. Tintock has brown hair, epaulettes and a feather plume, and still no visible gun, as before. Homing paper planes now look red and yellow for solo players and hosts too (only co-op guests saw a colour before): easy enough to spot on the red carpet? The flying bird has a chick's face.
- Batch 13: Lord Ticktock wears a gold crown (it was loose floating spikes), has a gold button nose, a night-sky pendulum window, white gloves and a cuckoo house with a heart on its door. Mirage has spiral scrolls, pink gems, slightly larger eyes and a heart on her wooden back. Her glare is a little whiter: clear enough, or too much? Clock hands and chime rings have a dark plum edge: easy to read on the carpet, whose border is gold too? As in the original, a chime ring hurts slightly outside its drawn edge (0.2): say if the drawing should be widened to match.
- Batch 14: power-ups are a gold coin, a smiling star and an acorn; items are gift boxes with a hint of their content on top. The Spark Coil's shot is a jagged bolt (it was a straight line): wanted? Bigger star-shaped flashes at the barrel: too much on fast guns? The Shadow Dash decoy is a violet, see-through Quickfinger. The picnic blanket has fewer, larger checks; its size is unchanged. In the mansion's raised and sunken rooms you now see ability effects that were hidden under the floor before. Co-op guests see real drops with labels.
- Batch 15: the picture is drawn at 0.8 of its size and enlarged with hard pixels, as in the original; smoother enlarging might suit the painted look better: say if you want to try it. Do the monsters' simpler shadows look right in motion?

## Original cost of every monster

Measured at commit 9f872fc. Plain / grumpy. Meshes = colour-pass draw calls each. Aim for the 3,000 triangle budget and no more meshes than today; at most 4% over in a crowd of 100.

| Kind | Meshes | Shadow meshes | Triangles | Game scale |
|---|---|---|---|---|
| puffcap | 7 / 6 | 2 / 2 | 4,365 / 4,489 | 1 |
| cottonsheep | 12 / 11 | 3 / 3 | 6,724 / 6,848 | 1 |
| bramble | 8 / 6 | 2 / 2 | 4,325 / 3,845 | 1 |
| jelly | 9 / 8 | 5 / 5 | 3,840 / 3,964 | 1 |
| jellykid | 9 / 8 | 5 / 5 | 3,840 / 3,964 | 0.55 |
| slime | 7 / 5 | 2 / 2 | 4,154 / 3,674 | 1.75 |
| slimemid | 7 / 5 | 2 / 2 | 4,154 / 3,674 | 1.05 |
| slimekid | 7 / 5 | 2 / 2 | 4,154 / 3,674 | 0.55 |
| piglet | 11 / 11 | 3 / 3 | 5,206 / 5,430 | 1 |
| stump | 10 / 9 | 4 / 4 | 4,368 / 4,492 | 1 |
| puffbee | 6 / 5 | 3 / 3 | 4,192 / 4,316 | 1 |
| snowdrop | 8 / 6 | 2 / 2 | 4,844 / 4,364 | 1 |
| peekamole | 6 / 6 | 2 / 2 | 4,902 / 5,126 | 1 |
| clockmouse | 10 / 9 | 5 / 5 | 4,898 / 5,022 | 1 |
| clownsnuffle | 13 / 13 | 5 / 5 | 7,918 / 8,142 | 1 |
| matryoshka | 7 / 6 | 2 / 2 | 5,967 / 6,091 | 1 |
| matryoshkamid | 7 / 6 | 2 / 2 | 5,967 / 6,091 | 0.75 |
| matryoshkakid | 7 / 6 | 2 / 2 | 5,967 / 6,091 | 0.52 |
| gumball | 9 / 8 | 2 / 2 | 6,548 / 6,672 | 1.7 |
| flutterbook | 5 / 4 | 2 / 2 | 3,142 / 3,266 | 1 |
| piejester | 13 / 11 | 4 / 4 | 6,572 / 6,092 | 1 |
| jackbox | 8 / 7 | 2 / 2 | 3,648 / 3,772 | 1 |
| tintock | 10 / 9 | 5 / 5 | 5,444 / 5,568 | 1 |
| ticktock | 14 / 13 | 3 / 3 | 5,491 / 5,615 | 1.75 |
| mirage | 10 / 9 | 0 / 0 | 10,422 / 10,546 | 1.5 |
| mirageclone | 9 / 8 | 0 / 0 | 10,398 / 10,522 | 1.5 |
| king | 8 / 6 | 2 / 2 | 5,059 / 4,579 | 3 |
| kingslime | 7 / 5 | 2 / 2 | 5,042 / 4,562 | 3.2 |

Guns were never measured: batch 7 must count meshes and triangles of each `makeGun(id)` on the old side first.

## How to add things

- **Build:** `tools/blender/<batch>.py`, importing `kit.py` (shapes in game space: x = model's left, y up, z = front; painted colour, glow, tint). Copy the shape of `puffcap.py` (monsters) or `town.py` (props). Run it in Jason's Blender through the Blender MCP, scene "Shroom Rush"; never touch or save their original scene. Then delete `tools/blender/__pycache__`.

```python
import runpy, io, contextlib, traceback
f = io.StringIO()
try:
    with contextlib.redirect_stdout(f):   # hides the exporter's log
        runpy.run_path('REPO/tools/blender/NAME.py')
except Exception: print(traceback.format_exc()[-1500:])
print([l for l in f.getvalue().splitlines() if 'bytes' in l])   # triangle counts and file size
```

- **Monster:** add the file to `FILES` in `src/sculpted.js`, extend `makeSculpted` for nodes it does not know yet (see Batch 5). It builds whatever parts the file has; do not special-case kinds. `makeMonster` already tries it first and falls back.
- **Still prop:** `prop(group, piece, x, y, z, color)` from `src/props.js` inside the group that `bake()` receives. It is then merged per map block. Pieces named `*trim*` or `*spots*` throw no shadow. New file: add its name to `FILES` in `src/props.js`; each file may fail alone. Piece names must be unique across all files, and `hasProps('piece')` asks for one piece.
- **Moving prop:** a `Group` tagged with `tagBlock`, with the `prop()` mesh inside it. Never tag the moving mesh itself: `newGame()` freezes childless tagged objects. Prove movement with two pictures taken at different times.
- **Smaller files:** `build(..., slim=True)` in `kit.py` leaves out glow and tint data where a mesh has none.
- **Shared paints** for props (WOOD, STONE, GOLD, IRON, `shade`, `wood`, `stone`, `gold`, `grey`) live in `kit.py`.
- **Repeated prop:** `InstancedMesh` with `propShape(piece)` and `propPaint`, grouped by block, `setColorAt` for variation.
- **Always:** keep the old builder behind `hasProps()` as fallback; keep every `block()` / `prop(x, z, w, d, h)` collision stamp, random-number call, gate order and spawn order exactly as they are (co-op syncs by index). Note that `mansion.js` has its own local `prop()` for collision, so import the drawing one under another name there.

Look: rounded, plump, slightly exaggerated shapes; darker at the bottom, warm light on top; painted shade instead of texture noise; warm wood, cream plaster, gold accents; soft glow only on lamps, eyes' sparkle and magic. Keep each thing's colours, size, position and personality. Seen from about 5-15 units away, so spend triangles on the outline, not small parts.
Traps met so far: a face that lists a corner twice crashes Blender itself (`kit.build()` now refuses it with an error; if Blender restarts, the scene "Shroom Rush" must be made again and the MCP add-on connected); glow above about 0.12 washes cream out; `tint` colours everything unless the Part is made with `Part(0)`; open shells throw ring-shaped shadows (close them underneath); removing hidden faces can leave see-through slits at eye level, so check from a low camera; anything lifted by a hop must lift the feet too, since feet hang on `root`.

## Testing

`tools/bench/run.sh <workdir> <old|new|miss> <page> [query]`, workdir outside the repo (a temp folder). `old` is the game before the upgrade, `new` the live files, `miss` the live code without the Blender files. Results land in `<workdir>/<side>/<page>.json` and `*.png`. Most runs take 3-10 s.

| Page | Checks |
|---|---|
| `tour` (`map=mansion`, `pics=0`, `cam=name,x,y,z,lookx,looky,lookz;...`) | cost at 212 town or 272 mansion views, pictures of every area. Then `python3 tools/bench/compare.py <workdir>` prints old against new |
| `kinds` | every monster's meshes, triangles and draw calls; crowds of 40, 85, 100 on both maps |
| `faces` (`types=bramble,g-bramble`) | pictures: walk, blink, bump, `>w<`, side, back, close-up; also size and mesh counts |
| `check` | crowd counts and real play: walk, bump, faces, removal, second new game |
| `stomp` | King's stomp and the Fizz hop: feet rise with the body |
| `play` | collision fingerprint (`grid`, `gridOpen` must equal the old side), gates, memory over four new games, GL errors. Run it on `miss` too |
| `timing` (`map=mansion`) | frame times. Run alone, old and new alternating, 3 rounds. `crowd=kind,kind,...` times 100 of them in view instead |

- `old` and `new` can run side by side for counts and pictures; never two runs of the same side, and never alongside `timing`.
- Mansion views vary between identical runs (moving parts): up to 47 draw calls and about 1,000 triangles in one view. Judge the mansion by the averages, and count a single view as over only if it repeats in 2-3 runs.
- `node` is not installed. Python has no Pillow (use `sips` to shrink pictures).
- Never tested: slower machines, other browsers, live co-op.
