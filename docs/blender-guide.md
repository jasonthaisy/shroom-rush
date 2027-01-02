# Making assets in Blender

How to get from nothing to a finished, checked asset in the game. Everything visible in Shroom Rush is made this way.
Read "The ten steps" and "Style", then the recipe for your kind of asset. Look things up in the rest.

Contents: [The ten steps](#the-ten-steps) · [Style](#style) · [Set-up](#set-up) · [How the kit works](#how-the-kit-works) · [Recipes](#recipes) · [Limits](#limits) · [Traps](#traps) · [Checks](#checks) · [Working fast](#working-fast) · [What was never tested](#what-was-never-tested)

`REPO` below means the absolute path of the repo, and `/path/to/work` (in the shell: `$W`) a work folder outside it. Replace both. Shell commands run from the repo root, on macOS.

## The ten steps

1. **Look at the style.** Open the three pictures under [Style](#style).
2. **Check Blender.** Load the Blender MCP tools, call `get_addon_status`. It must answer with a version (5.3.1 was used).
3. **Measure the old thing**, if there is one: size, pivot, meshes, triangles, colours. Its code-built version is still in `src/` as the fallback.
   Monsters: `tools/bench/run.sh "$W" old faces types=puffcap`, then read `$W/old/faces.json`.
4. **Copy a script.** The nearest existing one in `tools/blender/`, or `template_monster.py` / `template_prop.py`. Give it a name of its own.
5. **Build it into the work folder**, not into the repo. In Blender, through `execute_blender_code`:
   ```python
   import runpy
   runpy.run_path('REPO/tools/blender/run.py', init_globals={'SCRIPTS': ['template_monster', 'template_prop'], 'WORK': '/path/to/work/build'})
   ```
   `run.py` opens the right scene, prints triangles and bytes, and says which files differ from the repo's. `WORK` must be `$W/build`.
6. **Look at it in the real game**, early, before it is finished. The game's light is not Blender's:
   ```bash
   W=/path/to/work
   tools/bench/run.sh "$W" new faces 'file=build/assets/monsters/template_monster.glb'
   tools/bench/run.sh "$W" new pieces 'file=build/assets/props/template_prop.glb&color=0x4f9fd8'
   tools/bench/sheet.sh "$W/look.jpg" 2 900 "$W"/new/face-template_monster-row.png "$W"/new/face-g-template_monster-row.png "$W"/new/pieces-near.png "$W"/new/pieces-far.png
   ```
   `faces` shows a monster walking, blinking, bumped, saying goodbye, from the side and back, plain and grumpy. `pieces` shows props beside a Puffcap and a hero.
   Once a monster is in the game, see it among its neighbours: `tools/bench/run.sh "$W" new pieces 'pieces=torch&kinds=puffcap,g-puffcap,piglet,bramble'`.
7. **Change the script and repeat 5 and 6** until it is as good as its neighbours. Three to five rounds are normal. Do not settle for the first.
8. **Put it into the game**: run `run.py` without `WORK`, so that the file lands in `assets/`. Then add the loader entry and the fallback; see the recipe.
9. **Check it.** No line may start with `LOOK` unless you can explain it.
   - `tools/bench/recheck.sh "$W"` compares with the game before the Blender art.
   - `OLD=HEAD tools/bench/recheck.sh "$W" 3` compares with the last commit. It finds costs that the first one hides, because the old game was so much dearer.
   - `tools/bench/missing.sh "$W" assets/props/nature.glb` with your own file's path.
10. **Tidy up**: `git status --short` shows only files you meant to change. No `tools/blender/__pycache__`, nothing of yours left running.

## Style

Clean, hand-painted chibi in the spirit of MapleStory. "Wow, how polished for a browser game", not merely different from before.

| Town | Mansion | Characters |
|---|---|---|
| ![House in Shroom Town](style-town.jpg) | ![Grand Foyer](style-mansion.jpg) | ![Monsters and heroes](style-characters.jpg) |

**Shape.** Rounded, plump, slightly exaggerated. Roofs swoop, posts lean a little, stones bulge. Nothing is a bare box, ball or cylinder.
Things are seen from 5 to 15 units away: spend triangles on the outline, not on small parts. Each kind must be known by its outline alone at 15 units and be lovable close up.

**Monsters.** About 1 to 1.4 high before scaling, one plump body, short bean feet, a big cap or hat. The face sits low and wide:
- Eyes: black ink with a plum glow at the bottom and two white sparkles, 0.18 wide and 0.22 high, 0.15 to 0.2 from the middle. `face()` draws them.
- Cheeks: a blush that fades into the skin. Mouth: a small smile, or `mouth='open'` for a laugh.
- Every monster can blink, squint when bumped, and make the `>w<` face on goodbye. The grumpy twin gets a frown and dusky colours by itself.

**Paint.** No textures: colour is painted into the points and blends between them. The one exception, allowed by the owner, is the heroes' faces.

**Heroes' faces** must look finer than the monsters': tall anime eyes with a coloured iris, thick lashes and brows, a small mouth. `src/hero-faces.js` paints them in code. Each has a character of its own: Quickfinger's cat eyes and fang, Arrowleaf's raised brow and smirk, Thornguard's calm heavy brows, Starcaller's third eye that opens only when determined, Tinker's lamps on a screen.
- Light comes from above: darker and warmer or cooler at the foot, the main colour in the middle, light on top, and a soft shine up and to the front, near (0.35, 0.8, 0.48).
- Paint the shade under caps, roofs and brows. Monsters' bodies receive no real shadow, so without painted shade they look flat.
- Three tones per material: dark, main, light. Mix with `mix()` and `smooth()`. Shade towards plum or brown, never towards black.
- Palette: warm wood (`WOOD`, `WOOD_DARK`, `WOOD_LIGHT`), cream plaster `0xf8e8c4`, warm grey stone (`STONE...`), gold accents (`GOLD...`), dark iron (`IRON`). All in `kit.py`. Mansion: candy pink, cream, gold. Hollow: cooler and a little brighter, because it is always night there.

**Glow** is light a thing gives off, as a share of its own colour.

| Glow | For |
|---|---|
| 0 to 0.05 | wood, stone, plaster; white bodies (about 0.03, with bluish shade) |
| 0.1 to 0.13 | monsters' skin and caps. More washes cream out to white |
| 0.2 to 0.45 | gold, crowns, magic |
| 0.7 | lit windows and lamps |
| 0.9 | sparkles in the eyes |

**Keep** each thing's personality, colours, size, position and behaviour. If something is unclear, choose what is closest to how it is now, and tell the owner.

## Set-up

- **It is the owner's live Blender**, with unsaved work. Work only in the scene **"Shroom Rush"**. Never touch the other scenes (usually one called "Scene"), and never save, open, or reset a file or delete what you did not make. Do not start a second Blender.
- **The working scene** is called exactly `Shroom Rush`. It has no camera and no lights, and one collection per file: `puffcap`, `town`, `guns` and so on. `run.py` opens it, and makes it if it is missing. `kit.py` refuses to build in any other scene.
- **After a restart of Blender** the scene is gone, because the file is never saved. The owner must connect the MCP add-on again. Run `run.py` once and carry on: nothing is lost, since every model comes from its script.
- **"Not connected to Blender"**: try again a few times. Then go on with work that needs no Blender, and say so in your report.
- **MCP tools**: `get_addon_status`, `execute_blender_code`, `look`, `get_scene_info`. Use no online libraries or generators: they cost money and break the style.
- **Look in Blender**: `look` with `mode='angles'`, `shading='material'` and `target=['template_monster__root']`. With `shading='rendered'` the picture is nearly black (no lights) and shows the hidden frown on top of the face. A shadow shape can poke through a cap in Blender; it is never seen in the game.
- **A free place in the scene**: x = -24 and below, at least 6 apart, or neighbours get into the picture. The templates stand at -30 and -33.
- **Work folder**: any folder outside the repo. Page results land in `$W/new`, `$W/old`, `$W/miss`; files built with `WORK` in `$W/build/assets`.
- The tests need macOS, Google Chrome in `/Applications`, `python3` and `git`.

### run.py

```python
import runpy
runpy.run_path('REPO/tools/blender/run.py', init_globals={'SCRIPTS': ['nature']})                                     # writes assets/props/nature.glb
runpy.run_path('REPO/tools/blender/run.py', init_globals={'WORK': '/path/to/work/build'})                          # rebuilds everything, compares every byte
```

Rebuilding everything takes a few seconds and must end with every file "with the same bytes as in the repo". It proves that the scripts and the files belong together.
Run it after any change to `kit.py`. One script can write several files: `town_monsters_b.py` makes five monsters and `hazards.glb`.
A run replaces the collection of the same name in the scene. That is intended.

## How the kit works

`kit.py` describes shapes in **game space**: x = the model's **left**, y = up, z = the way it faces. The ground is y = 0, and 1 unit is 1 unit in the game.
A `Part` is one mesh, and so one draw call. You add shapes to it. `build()` turns Parts into Blender objects, and `export()` writes the `.glb`. Axes are converted for you.

| Shape | Use | Paint gets |
|---|---|---|
| `lathe(profile, seg, paint, at=, squash=, away=, bend=)` | anything round. Profile = (radius, height) from bottom to top; radius 0 closes an end | point (before `at`), share of the way, angle (0 = front) |
| `ball(at, size, seg, rings, paint, bend=)` | balls, beans, blobs | the same |
| `tube(path, radii, seg, paint, side=, flat=)` | thorns, ears, arms, tails; leaves with `flat=0.25` | point, share of the way, angle |
| `box(at, size, paint, bevel=, turn=, skip=, top=)` | beams, planks, bricks. `skip=('-y',)` leaves out faces nobody sees | point from the box's middle, direction of the face |
| `poly(points, out, paint)` | one flat face that looks towards `out` | point |
| `sweep(path, side, width, height, paint)` | a bent square beam | point |
| `patch(skin, center, normal, up, size, seg, rings, paint, lift=, puff=, alpha=)` | a disc laid onto a surface: spots, windows, cheeks | u, v (-1 to 1), share from the middle |
| `stroke(skin, points, width, color)` | a brush line on the front: mouths, brows | plain colour only |

- `lathe`, `ball`, `tube` and `patch` need a **function** as paint. `box`, `poly` and `sweep` also take a plain colour.
- `patch` shoots at the surface from 1 unit out along `normal`. With a slanted normal put `center` close to the surface, or the patch lands somewhere else without an error.
- `skin` is `part.surface()`: take it when the surface you want is there, before you add things that stick out in front of it.
- `away` is a point inside the shape. It decides which side is outside.
- `glow=` and `tint=` go with every shape. `part.move(start, turn, shift)` turns and shifts all points added since number `start`.
- **tint** says what the game may colour. Monsters use `Part()` (tint 1: turns dusky on the grumpy twin) and `tint=0` for what must keep its colour. Props use `Part(0)` and `tint=1` for what `prop(..., color)` dyes; paint that in greys.
- `part.alpha = 0.8`, set **before** adding shapes, makes them see-through and gives the whole mesh the see-through material. Monsters only.
- Helpers: `rgb(0xrrggbb)`, `mix(a, b, t)`, `smooth(from, to, x)`, `curve(points, count)`, `shade(dark, main, light, height)`, `wood(h)`, `stone(h)`, `gold(h)`, `grey(v)`; for monsters `face()`, `foot()`, `rig()`, `save_monster()`.
- Many scripts hold more: `leaf`, `sprout` (`town_monsters_a.py`), `cloud`, `flower` (`mansion_monsters_a.py`), `star`, `ribbon`, `metal`, `cloth` (`mansion_monsters_b.py`), `heart`, `curl` (`mansion_bosses.py`), `loft`, `band`, `bore` (`guns.py`), `boulder`, `gem` (`areas.py`), `heart`, `rose`, `lumps` (`mansion_a.py`). Copy them; importing a script would run it.

**Names.** Objects are called `<file>__<piece>`. Pieces use lower case, `_L` and `_R` (left is +x). No dots: the loader drops them.

**Files** hold positions, normals, `Color`, and `_GLOW` and `_TINT` where used. No textures, no UVs, no materials that matter, no lights, no compression. `slim=True` leaves out empty glow and tint data; always use it.

## Recipes

### Monster
Copy `template_monster.py`, or the nearest of `puffcap.py`, `town_monsters_a.py` (ears, four feet, arms), `town_monsters_b.py` (see-through, wings, mound), `mansion_monsters_a.py`, `mansion_monsters_b.py` (extra moving parts), `mansion_bosses.py`.

The animator (`src/animate.js`) overwrites position, rotation and scale of the moving pieces every frame. So each piece needs its **pivot** in the right place, no rotation, and scale 1. Give it as `name=(Part, pivot)` to `rig()`; draw the shape where it stands on the monster, not around the pivot.

| Piece | Pivot | What moves | Throws a shadow |
|---|---|---|---|
| `skin` | (0, 0, 0) | hops, tilts and squashes with the whole body | yes |
| `eyes_open`, `eyes_shut`, `eyes_ko`, `mouth_ko`, `lips`, `frown` | from `face()` | shown and hidden; open eyes squash to blink | no |
| `cap` | its lower rim, on the axis | squash, tilt | yes |
| `ear_R`, `ear_L` | root of the ear | swing | yes, unless tiny |
| `arm_R`, `arm_L` | shoulder | swing | yes; with a `shadow` piece only if they have `arm_R_shadow` |
| `wing_R`, `wing_L` | root of the wing | flap | yes |
| `tail` | where it is attached | wags | no |
| `foot_R`, `foot_L`, or `foot_FR`, `foot_BR`, `foot_FL`, `foot_BL` | middle of the foot | steps, by itself: feet do not hang on the body | no |
| `mound` | (0, 0, 0) | the heap of a digger; stands on the ground | yes |
| `shadow`, `cap_shadow`, `<piece>_shadow` | same as its piece | never seen: the simple shape that throws the shadow | - |
| `key`, `balls`, `lid`, `crank`, `spring`, `head`, `min`, `hour`, `pend`, `door`, `bird`, `cone`, `glass`, `bell_R`, `bell_L` | see `src/funhouse.js` | special moves of the mansion's monsters | `lid`, `head` |

- `makeSculpted()` in `src/sculpted.js` builds whatever pieces the file has. Do not add special cases per kind. A new sort of piece gets a name there.
- Call `face()` before you add a snout or anything else in front, or give it `skin=`.
- Always add a closed, simple `shadow` shape (60 to 300 triangles). It costs no draw call.
- The grumpy twin comes from the same file. Look at it: `faces` shows it.
- Keep the outline within about 5% of the old one, because hit areas (`TYPES` in `src/monsters.js`) are fixed.
- **Into the game, new look for an old kind:** `save_monster('name', make(), x, slim=True)` in the script; the file name in `FILES` of `src/sculpted.js` (it is there for all kinds of today). Kinds that share a file go into `SIZES`.
- **Into the game, a new kind:** also an entry in `TYPES` (the grumpy twin follows by itself), a simple fallback branch in `makeMonster()` in `src/models.js`, its size in `SCALES` there if not 1, and its waves in `TOWN_ROSTER` (`src/waves.js`) or `MANSION_ROSTER` (`src/mansion.js`), with the grumpy debut and name (town: `src/grumpy.js`). Without the fallback branch a missing file crashes the game.
  - In `TYPES`, `head` and `body` are [height of the middle, radius] of the two balls that shots can hit, `r` is the radius on the ground, `color` is for the poof. Copy the nearest kind. Thin parts that stick out (ears, spout, handle) may lie outside the balls.
  - A kind that is in no wave does no harm, and the test pages can show it. `recheck.sh` compares only kinds that the other side has too: compare a new one with "Limits" yourself, from `$W/new/faces.json`.

### Still prop
Copy `template_prop.py`, or `town.py`, `areas.py`, `hollow.py` (outdoors), `mansion_a.py`, `mansion_b.py` (indoors).
- Origin at the ground centre, front towards +z. Indoors: pieces for a wall have the wall at z = 0; mouldings, posts and logs are 1 long and are stretched by the game.
- Two pieces per thing: `name`, which throws a shadow, and `name_trim` for all small parts. Any name with `trim` or `spots` in it throws none.
- **A new gun or hero also needs a picture in the HUD**: add it to `tools/blender/hud.py` and, at the same place in the list, to `HUD_GUNS` or `HUD_ICONS` in `src/ui.js`, and set the number of cells in the `.art` and `.gunart` rules of `style.css`. Run `guns.py` first, because the silhouettes are traced from the guns in the scene. A gun without a picture shows only its name.
- Piece names must be unique over **all** files in `assets/props`. `python3 tools/bench/names.py` checks it.
- **Into the game:** add the piece to an existing file's script, or a new file to `FILES` in `src/props.js`. Then, inside the group that is passed to `bake()`:
  ```js
  if (hasProps('birdhouse')) { prop(g, 'birdhouse', x, 0, z, color); prop(g, 'birdhouse_trim', x, 0, z); }
  else part(g, 'box', 0x8a5a34, 0.6, 2, 0.6, x, 1, z);   // the simple look
  block(x, z);                                           // collision: the same for both looks, never changed for looks
  ```
  In `src/map.js`, call `block()` for a new prop **after** `decorate()` and before the group's `bake()`: `decorate()` skips blocked cells before it draws its random numbers, so an earlier `block()` moves all pebbles and flowers after it. Add the spot to `bare` before `decorate()`, so that nothing grows through the prop.
- **Where to put it:** cells are 2 x 2 with their middle on odd coordinates, so a prop 2 wide goes on odd x and z. Keep clear of `SPAWNS`, `STATIONS`, gates, torches, burrows and the roads. In the town square use the group `square`, not `g`. Look at the spot with `tour` and `cam=`. Stay near the other things of the map block: see the trap "One view became much dearer".
- `bake()` joins still props into one mesh with shadow and one without per map block of 40 x 40. So a still prop costs triangles, hardly any draw calls.
- Give the trim of a dense area, or each part of a big area, its own group with its own `bake()`. Keep a group inside one 40-unit block (`corner()` in `src/hollow.js`).
- In `src/mansion.js` the drawing function is called `piece`, because `prop(x, z, w, d, h)` there is the collision stamp. Put things into `rooms[n]`: 0 foyer, 1 basement, 2 courtyard, 3 library, 4 shaft, 5 Big Top, 6 bunker. They are baked and hidden with their room. Painted floors and walls belong in `rooms[n].userData.shell`.

### Moving prop
- Build it with its pivot at the origin. In the game: a `Group` that is placed and tagged with `tagBlock(group, blockOf(x, z))`, and the `prop()` mesh inside it, which moves. Never tag the moving mesh itself: `newGame()` freezes tagged objects without children.
- In the mansion use `near(object, x, z, radius)`: it hides the thing in the fog by its own spot. `joined(group, build)` in `src/mansion-shell.js` makes one mesh of many pieces.
- Leave it out of the group that gets baked, or it stands still for ever.
- Prove that it moves: two pictures at different times, or the `moves` page.

### Repeated prop
- Hundreds of the same thing: an `InstancedMesh` with `propShape('piece')` and `propPaint`, one per map block (`groupByBlock`), and `setColorAt` for small differences in colour. Copy `inst()` in `src/map.js` or `scatter()` in `src/scenery.js`.
- Very few triangles each: a tuft has 9, a flower 25, a pine 66, an oak 70.
- `bare` in `src/map.js` lists round spots where nothing small grows. Use it instead of changing the random calls.

### Gun
- Copy a gun in `guns.py`. One mesh, called `gun_<id>`. The grip is at the origin and the barrel points along +z, at the size of the code-built gun in `makeGun()` (`src/models.js`).
- It is seen from behind and above in the hand, and from the side at 1.8 times the size on a counter. Make both good.
- The flash sits at the front end of the mesh (`userData.tip`). Shots start 0.6 in front of the hand for every gun; leave that.
- New gun: `GUNS` in `src/weapons.js`, the fallback in `makeGun()`, a shop if it needs one. Check with `tools/bench/run.sh "$W" new guns guns=acorn,popper`.

### Hero
- `heroes.py`. The skeleton and the six clips (idle, walk, sprint, jump, fall, sit) come from Kenney's models in `assets/characters/character-*.glb`, which are also the fallback. Every shape is ours.
- Draw at game size, about 1.6 up to the hair, with arms stretched out sideways. The script scales it to Kenney's size (divided by 2.4). `on('arm-left')` says which joint the next shapes follow; joints: `root`, `leg-left`, `leg-right`, `torso`, `arm-left`, `arm-right`, `head`.
- **New heads and bodies** are round, not blocky: `round_head()`, `round_arms()`, `round_legs()` and `lock()` (a strand of hair), as all five use them; `scalp()` gives places on the head for strands. A pear-shaped body, slim shoulders, big soft boots.
- **Painted face**: `round_head()` marks the bare skin with `_TINT` 1, and `src/characters.js` lays the picture on it from the front, inside the same mesh, so it costs no draw call. Colours and details per hero: `LOOKS` in `src/hero-faces.js`. Do not model eyes, cheeks or a mouth as well.
- Three moods: neutral, determined (sprint, and 1.5 s after an ability), sleepy (nap). No blinking. `hero.mood.value` holds the mood; in co-op `brave` is sent along with each player.
- Round ends sit inside the neighbouring part, so no joint opens. Import and export run at 30 fps, and `save()` deletes the clips after each hero; keep both.
- The hand, the shield and the gun stand in fixed places (`src/characters.js`). Keep the arms' length.
- Check with `tools/bench/run.sh "$W" new heroes`.

### Hazard, shot, item or effect
- `hazards.glb` and `src/hazards.js`: puddles, warning rings, snowballs. `shots.glb` and `lookMesh()` in `src/funhouse.js`: what mansion monsters throw. `bossfx.glb`. `items.py` and `src/effects.js`: drops, items, abilities, pranks, bullets.
- Same size, middle and direction as what it replaces. Reach, damage and timing are decided elsewhere; do not touch them. Draw a danger zone at its true edge.
- In `effects.js`: `solid(piece, simple, paint, color)` for solid things, `glass(piece, simple, color, opacity, edge)` for see-through ones. End an effect with `discard(material)`, never by disposing the whole object: shapes are shared.
- A new puddle colour is made with `pool()` in `hazards.js`, or co-op guests see the wrong one.
- Host and guest must see the same. A guest knows only what the host sends (`src/coop.js`).

### What stays code-built
Sky, mountains, stars, motes, smoke, window glass, labels, damage numbers, water that scrolls (`runWater()` over a sculpted piece), the painted patterns of floors, walls and ceilings (`src/textures.js`, `src/mansion-paint.js`), and the simple look used when a file is missing. Everything else is modelled.

A new ground colour in town must be added to `GROUND` in `src/map.js`, or it becomes dirt. The order of `SURFACES` decides which ground grows over which.

### Walls, floors or ceilings of the mansion
`src/mansion-sight.js` says which part of the house can be seen from which; the rest is not drawn. When a wall, floor or ceiling moves, make it again:
```bash
tools/bench/run.sh "$W" new sight 'rays=3e8' && python3 tools/bench/sight.py "$W" fresh
tools/bench/run.sh "$W" new sight 'views=6000&seed=5' && python3 tools/bench/sight.py "$W"
```
`sight.py` **writes into `src/`**. Repeat the second line with other seeds, and with `&open=0` (gates shut), until no view looks different any more. That takes many seeds, about 20 seconds each: the finished table has 1,112 pairs, a fresh one only about 960 after the first line. The table is tested by sampling, not proven.

## Limits

| Asset | Triangles | Meshes | Shadow |
|---|---|---|---|
| Monster | 3,000 visible | up to 6 for simple kinds; 8; more only if more parts really move (11 is the most) | a simple shape of 60 to 300 triangles; 2 casters, 4 at most |
| Boss | 4,500 (Mirage 6,300) | up to 13 | 2 |
| Hero | about 3,000 | 1, 7 joints | the same mesh |
| Gun | 300 to 600 | 1, plus 1 if a part turns | the same mesh |
| House, mill | 1,500 to 1,700, at most 450 of them not `trim` | baked | not the trim |
| Station, gate, cart, stall | 200 to 660 | baked, plus 1 per moving part | not the trim |
| One small prop that stands alone (signpost, statue) | up to 900 | baked | not the trim |
| Small prop, repeated often | 100 to 200 | baked or instanced | |
| Pine, oak / tuft, flower | 70 / 9 to 25 | instanced | trees yes, tufts and flowers no |
| Shot, drop, bit | 10 to 260 | 1 | only if it helps to dodge |

- **Whole scenes** decide: no rise in draw calls or triangles in total against the game before the Blender art. The owner allows 2 to 4% over in total where it clearly buys better looks. There is a lot of room now (see the table below), but do not spend it all on one thing.
- **What costs most**, in this order: separate meshes (each is a draw call, and one more in the shadow pass), shadow casters, triangles seen from everywhere (clouds, trees), and pieces far away from the rest of their map block.

| Average of one view | Before the Blender art | Now |
|---|---|---|
| Town: draw calls + shadow | 285 + 129 | 108 + 39 |
| Town: triangles, colour / with shadow | 125.6k / 179.4k | 108.2k / 154.3k |
| Mansion: draw calls + shadow | 316 + 133 | 97 + 46 |
| Mansion: triangles, colour / with shadow | 52.0k / 86.8k | 33.9k / 47.5k |
| 100 monsters in view, town: calls + shadow | 905 + 454 | 628 + 302 |
| 100 monsters in view, mansion: calls + shadow | 1,227 + 474 | 822 + 298 |

## Traps

### Blender and the scripts

| Sign | Cause | Fix |
|---|---|---|
| Blender crashes and the owner's unsaved work is gone | a face that lists a corner twice, or two faces with the same corners | `kit.check()` refuses such faces and names the piece. Never go around it. In code of your own, call `kit.check()` first, and only then set normals. Try new shapes in small steps |
| "repeats a corner" | two points of a ring fell together, for example at a tip | use radius 0 there: the kit then makes one point. In faces of your own: `list(dict.fromkeys(face))`, and drop it if fewer than 3 are left |
| "uses the same corners as another face" | a flat shape built with a front and a back from the same points | give the back its own points, a hair apart |
| `the open scene is "...", not "Shroom Rush"` | the script was run directly while another scene was open | run it through `run.py` |
| "patch misses the surface" | the patch reaches past the edge, or its centre is more than 1 unit away from the surface | make it smaller, or move the centre nearer. Rays start 1 unit along `normal` from `center` |
| `'NoneType' ... ` in `stroke` or `face` | the face hangs over the edge of the head; often the brows of the grumpy twin on a narrow forehead | lower the eyes, reduce `size`, or widen the forehead |
| `'tuple' object is not callable` | a plain colour given to `lathe`, `ball`, `tube` or `patch` | `lambda *_: colour` |
| A change in `kit.py` has no effect | Blender keeps modules in memory | keep the `importlib.reload(kit)` line in every script |
| Names end in `.001`, or the loader misses pieces | an object or clip of that name still exists | build through `build()`, which clears the old collection. Heroes: delete the clips after each hero |
| A hollow cone or bore is inside out | `lathe` turns the whole skin one way, by its larger part | give `away`, or use a flat plate (`bore()` in `guns.py`) |
| A bent shape is also shifted | `bend` gets the whole point, along the axis too | change only the coordinates you mean |

### Looks

| Sign | Cause | Fix |
|---|---|---|
| Cream turns white | glow above about 0.12 | lower the glow. White bodies: about 0.03 and bluish shade |
| Cheeks look mauve | pink blush on orange or brown skin | `blush=rgb(0xff7a70)` or redder |
| Things that should stay white or gold turn dusky on the grumpy twin | their tint is 1 | `tint=0` on those shapes |
| Everything takes the colour given to `prop()` | the Part was made with `Part()` | `Part(0)`, and `tint=1` only where wanted |
| The face lies on the snout, or inside it | `face()` was called after the snout was added | call it first, or pass `skin=` |
| Patches sink into the body, or flicker | too few points on a strongly curved surface | two rings instead of one; at least 6 sides; a little more `lift` |
| Painted light is blotchy, or a checked pattern becomes slanted stripes | colours blend along the diagonals of the faces | lay thin strips on top instead, or use the stripes on purpose, as the template's cap does |
| A colour border is blurred | colour blends between rows of points | two rows almost on top of each other, or two separate shapes |
| A paper-thin thing vanishes seen from its edge | it has no thickness | a closed wedge |
| Something is invisible from behind, through a window or a gate | only faces that look at the camera are drawn, and it was built without a back because it "hangs on a wall" | `backs` page (see Checks). Give it a back (`clock()` in `mansion_a.py`) or two fronts (`cog(both=True)` in `mansion_b.py`). Thin plants outdoors: draw them with `leafPaint`, which costs no triangles |
| Slits at eye level, or a look inside | hidden faces were left out too eagerly | check from a low camera and from behind; big props need closed shells, because the camera can get into roofs |
| Opaque things show through a see-through body | they are drawn behind it | leave them out, or paint them on. Add inner shapes before outer ones |
| Something floats when seen from outside, in the menu | it was only checked from inside the room | look at the menu picture too |
| Rings around a barrel show gaps | they have fewer sides than the barrel | the same number of sides |

### Shadows

| Sign | Cause | Fix |
|---|---|---|
| Ring-shaped shadow | an open shell | close it underneath, or give it a closed `shadow` shape |
| Light under the feet of the shadow | the flat underside of the shadow shape is too close to the ground | hollow it: start the profile at (0, 0.34) and come down to about 0.15 at the rim, as the template does |
| A line of light along a wall | a single thin wall faces the sun | a second skin 0.2 behind it |
| The feet stay on the ground while the body jumps | feet hang on the root, not on the body | whatever lifts the body must lift the feet; see `charge` in `src/animate.js`. Check with the `stomp` page |
| Cost of the shadow pass rose though the model is simpler | the detailed mesh throws the shadow | add `shadow` and `<piece>_shadow` |

### In the game

| Sign | Cause | Fix |
|---|---|---|
| A prop somewhere else changed its shape | two files use the same piece name; the last one loaded wins | `python3 tools/bench/names.py` |
| One view became much dearer | one piece far from the others, or at the outer corner of its map block, stretches the baked mesh, so all of it is drawn in more views | move it towards the middle of the block, or bake it in a group of its own. `OLD=HEAD tools/bench/recheck.sh "$W" 3` shows it |
| Draw calls doubled in an area | its group crosses a border between map blocks (every 40 units) | split it, or move the group |
| Something that should move stands still | it was baked, or the moving mesh itself is tagged | see "Moving prop" |
| Something is drawn although it is lost in the fog | it was added after the map was built, or has no tag | tag it before the end of `buildMap()` / `buildMansion()` |
| The pictures on a wall or floor are ruined | `bake()` took it | put it in `userData.shell` |
| An error about `uv` in `pour` or `compact` | Blender pieces have no UVs, and an unlit or textured material was put on one before baking | only `propPaint` pieces are baked with the Blender ones. For water: `runWater()` |
| Meshes are invisible after a second new game | `newGame()` frees every shape under the world | do not touch `renderer.info.render.frame++` in `src/main.js`; free only what you made yourself |
| Memory grows with each effect | materials or shapes made per use are never freed | share them, or use `discard()` |
| Effects have their simple look although the files are there | `createFx()` runs before the files are loaded | choose the look when the effect is shown, or in `fx.clear()` |
| The mansion crashes when a town file is missing | a builder asks for one piece and uses pieces of another file | `hasProps()` for every file you use. Test with `missing.sh` |
| Things pop in at doors, or are missing through a gap | the table of what is in sight is old | see "Walls, floors or ceilings of the mansion" |
| Co-op players see different things | order or number of seeded random calls, gates or spawns changed | keep all of them in both looks; add new ones only at the end |
| Collision is off by one unit | a footprint 2 wide at an even coordinate shifts by 1 | match the art to where the collision is (`blockMid()` in `src/map.js`); do not move the collision. The `hitboxes` page finds them |

### Tests

| Sign | Cause | Fix |
|---|---|---|
| A test page contacts the internet | `?local` is missing in an address | put `local` in the query of the outer page **and** of every inner frame. Never test on the public co-op server |
| The game hangs while loading | a server with a short queue drops script files | use `tools/bench/server.py`, not a plain Python server, for test pages |
| "port ... is in use" | another run of the same side is going on | wait. Never run one side twice at once |
| One mansion view is over, then not | moving parts: up to 47 draw calls between identical runs | `recheck.sh "$W" 3` counts only views that are over in all three |
| Averages are fine, one spot is slow | the standard spots are 13 to 20 units apart and leave out the Big Top | `tools/bench/run.sh "$W" new tour 'map=mansion&pics=0&rooms=bigtop&step=6'`, on old and new, then `compare.py` |
| The cost of heroes is missing | the tour hides the hero | the `heroes` page |
| Two versions differ in a run with a fixed random seed | three.js uses `Math.random` for its ids, so the numbers shift | leave those calls out, as the `bosses` page does, or compare averages over some 250 seeds |
| Monsters do not move in a test page | `render()` only draws | call `step()` too. Read `g.monsters` after `newGame()`, which makes a new list |
| No errors with all files missing, a crash with one | removing everything hides bugs | `missing.sh` removes one at a time |

## Checks

`tools/bench/run.sh <workdir> <old|new|miss> <page> [query]` opens one page on one side. `old` is the game before the Blender art; `OLD=HEAD tools/bench/run.sh ...` takes the last commit instead. `new` is the working copy, `miss` the working copy without Blender files. Results: `$W/<side>/<page>.json` and pictures. Each page explains itself in its first lines (`tools/bench/pages/`).

| Changed | Look at | Must hold |
|---|---|---|
| Monster | `faces`, `kinds`, `check`, `stomp` | size within 5%, no more meshes, shadow meshes or triangles than before, all faces work, a crowd of 100 is no dearer |
| Mansion boss | also `bosses` | the same numbers as `old`; Mirage and her clone without one differing pixel |
| Prop | `pieces`, `tour` with pictures | cost per view; `cam=name,x,y,z,lookx,looky,lookz` adds your own pictures |
| Where a solid prop stands | `hitboxes`, also with `map=mansion` | `off` lists no prop a whole unit beside its cells (neighbours that touch may be listed by mistake); `hitboxes.png` shows it from above |
| Anything flat, hollow or on a wall | `backs` | `backs.png` shows no large red spot: red is where a player can see a missing back |
| Moving things of the mansion | `moves` | the same numbers as `old`, except `gear` (random start angle) |
| Gun / hero / item, effect | `guns` / `heroes` / `items` | no errors; pictures |
| Anything a co-op guest sees | `guest` with `local` | the guest sees what the host sees |
| Names during a run | `nametags` with `local` | `bad` is empty; a picture of a typed name over a hero |
| The Mystery Chest | `chest` with `local` | solo, stealing, two buyers at once and a late joiner; pictures of every phase |
| Thornguard's charge (`src/bulwark.js`) | `bulwark` with `local`, and again with `local&lag=80` | every entry of `checks` is true: keys, smooth push, damage only after the stop, walls, a guest who charges |
| Arrow rain, decoy, turret and ice of a teammate (`src/casts.js`) | `casts`, `castend` and `blasts` with `local` | every entry of `checks` is true: host, guest and another guest see them, and no aiming; picture |
| What Starcaller, Quickfinger and Tinker see while aiming (`src/aim.js`) | `aims`; `dash` for where she may land | every entry of `checks` is true: keys, the preview is where it happens, nothing behind walls; pictures |
| The Shield, or items in the chest | `shield` with `local` | `failed` is empty: damage, odds, full hands, guest, late joiner, stealing |
| The evil mushroom doll, or where the chest can go | `doll` with `local` | odds, every spot free and reachable, sealed parts left out, host and guest agree; pictures of the doll and of every spot |
| Everything, always | `play` | `grid` and `gridOpen` equal on `new` and `miss`, always; equal to `old` too, unless you added or removed a prop with collision: then the number of blocked cells differs by exactly yours. Memory level |

```bash
W=/path/to/work
tools/bench/recheck.sh "$W" 3                              # every page on all sides and a summary, one to two minutes; before each commit
tools/bench/missing.sh "$W"                                # every file missing once, about a minute
tools/bench/timing.sh "$W" town                            # frame times, 3 rounds; let nothing else run. Also: mansion
tools/bench/timing.sh "$W" mansion cottonsheep,gumball     # the same with 100 monsters in view
tools/bench/run.sh "$W" new guest 'local&map=mansion&kinds=clockmouse,g-gumball'
WAIT=110 tools/bench/run.sh "$W" new backs 'map=mansion&step=8'      # missing backs, half a minute; the town with step=12, one area with area=shaft&step=4
python3 tools/bench/compare.py "$W/recheck/town-1"         # all views of one tour that are over the limit
python3 tools/bench/names.py                               # piece names, no name twice
```

- `recheck.sh` compares with the game before the Blender art. For "did I change anything else?" use `OLD=HEAD tools/bench/recheck.sh "$W"`: whatever you did not touch must be equal.
- A picture beats a number for looks. Put old and new side by side with `sheet.sh`, near and far, and judge honestly.
- Then play it yourself where the asset appears; for late waves use Dev mode (`README.md`).
- Frame times on a fast Mac say little about slow computers. Draw calls and triangles are the real limit.

## Working fast

- Measure first, then model. Most time is lost on a shape with the wrong size or pivot.
- Copy a script that already looks right, and change it.
- Small steps: one shape, run, look. A script takes less than a second, a test page 2 to 5.
- Look in the game from the first rough shape on. Colours in Blender are misleading.
- One contact sheet with 4 to 8 pictures says more than 20 single ones, and costs far less to read.
- Run different sides or different work side by side: `old`, `new` and `miss` have their own ports, and so has `missing.sh`. Timings run alone.
- One family of assets per session or subagent, and one user of Blender at a time.
- After several honest attempts that do not get better, keep the old look, and say why.

## What was never tested

Say so in your report instead of guessing:
- slower computers, phones and integrated graphics (all timings are from one Apple M5);
- other browsers than Chrome (Safari, Firefox, Edge);
- co-op over a real network: only host and guest in one browser with `?local`;
- other systems than macOS, for the tools.
