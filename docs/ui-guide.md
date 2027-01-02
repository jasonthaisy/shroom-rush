# The look of the UI

The principles behind the HUD, for anyone who changes a screen: HUD, main menu, pause, sound, game over.
The HUD was redone first and the menus followed; the owner chose both from mockups. "Decided" below holds for every screen.

![The HUD in play](style-hud.jpg)

## The idea

The game is the picture, and the UI is light lettering on top of it. Modern and sporty like the HUD of Overwatch, but simpler and flat (2D). The world is round, plump and colourful; the UI is calm, grey-white and slanted, so the two never compete.

## Principles (decided)

1. **No boxes behind things.** No panels, frames, wood or padded buttons around plain information. Wave and FPS are only text. A dark see-through ground is used only where something has to be read as filled or empty: bars, the ability tile.
2. **A little see-through.** All lettering lets the game shine through. Bars stay solid, because they are read in a split second.
3. **One slant.** Italic letters, and shapes that lean the same way: bars 19 degrees, the ability tile 9. No round corners, except for things that are round, like the coin.
4. **Size says what matters.** Three steps: the number you need now (health, ammo) is big, its context (`/ 100`, `/ 180`) small and fainter, labels smallest. Fainter, not another colour.
5. **Colour has a meaning**, and everything else is grey-white:

   | Colour | Means |
   |---|---|
   | grey-white `#eef1f6` | everything ordinary, health |
   | ice blue `#8fdcff` | shield, ability charging, power-ups; on the ground: what an ability would do, for every hero (a click confirms) |
   | gold `#ffcf4a` | coins, an ability that is running |
   | red `#ff6a50` | locked or wrong |
   | green `#7fdc6a`, orange `#ffab3d` | how hard a map is: Easy, Intermediate (main menu only) |

   In co-op every hero has a colour of their own (`src/mates.js`): blue Thornguard, green Arrowleaf, purple Starcaller, orange Quickfinger, pink Tinker. It is on the name over the head and on the arrow on the map, and nowhere else.
   Perks keep the colours of their shops, as small slanted marks.
6. **Pictures before words, but names stay.** Guns are silhouettes of their real models, abilities are icons that show what happens (Shadow Dash: a runner leaving a faded copy behind). A plain symbol that could mean anything was turned down. The gun's name is still shown.
7. **What belongs together stands together.** The name is under the silhouette and above the ammo; above the silhouette it would be between two guns and could mean either. The ability is beside the ammo, its key under it, the seconds over its icon.
8. **Things keep their place.** Players know where to look. Change the look first, and move something only for a reason.
9. **Smaller than you think.** The first version of the lower half was too big and was cut by a fifth, prompts included.
10. **Show things only when they matter.** The sprint line only while sprint is not full, shield (blue, over the health it protects) only if you have one, `+45` for two seconds after earning it.
11. **Motion is short and means something.** A pop for a new item (0.6 s), a white flash when the shield is hit (0.25 s), the blue filling up and its number counting when you put a shield on (0.6 s). Nothing moves for decoration.

## Building blocks

All in `style.css`, from "The HUD" on; the markup is `#hud` in `index.html`, the code `src/ui.js`.

- **Font**: Barlow Condensed, bold italic, in `vendor/`. Whole sentences and the list of keys use Barlow Medium, upright. Names over teammates during a run use Barlow Condensed bold, upright. Those are the only three cuts in the repo. Another cut needs its own file there, from the same open licence; load nothing from other servers. The capital Q is our own, because Barlow's looks like an O when small: `tools/letter_q.py` makes it, in all cuts.
- **Sizes**: `calc(var(--u) * N)`, where N is pixels on a 1920 x 1080 window. `--u` follows the window, with a lower limit that keeps small windows readable. `--full` is the same without the cut of a fifth for the lower half. Outer margins are 48 at the sides and 42 to 48 at the top and bottom.
- **Colours**: `--ink`, `--soft` (fainter), `--ice`, `--gold`.
- The colours are in `:root`; `#hud` and `.screen` (menus, a little less see-through) each set their own `--u`. In the menus `--s` is `--u` cut by a fifth, for buttons, hero details and the room code.
- **Shadow**: every letter has a small dark one and a soft wide one. It keeps grey-white readable on sky, sand and snow. Look at new text on a light and on a dark place.
- **Icons**: one-colour masks made by `tools/blender/hud.py` (see `docs/blender-guide.md`), coloured with `background-color`. `.art` shows an ability or the coin, `.gunart` a gun.
- **Teammates** (`src/mates.js`): names are page text over the picture, not sprites in it; the picture is drawn small and scaled up, which makes letters fuzzy. On the map an arrow shows where a player looks; your own has a white edge. Asleep: a pulsing Zz in their colour instead of the arrow, always upright.
- **Fallback**: without the pictures the HUD shows names (`guns-ok` and `icons-ok` on `#hud`). Anything new needs one too.

## The menus (decided)

- **The world stays visible.** The menus lie over the live game, darkened only where there are letters.
- **Main menu: your hero on stage.** `src/stage.js` puts the chosen hero in the middle of the map, large, and the camera before them. In a room you are always in the middle on your own screen, a little in front; the others fill in left, right, far left, far right as they join. A map says where with `stage`.
- **Everything else is around the hero**: title top left, maps, sound and controls top right, the hero's details on the right (right-aligned), the room and the buttons bottom left, the five small portraits at the bottom.
- **The title**: SHROOM over RUSH, both starting at the left, then Puffcap (large, in front) and Bramblecap (small). No picture takes the place of a letter: people read "Shrom". The last thorn ends under the foot of the M, so a change to the font or the drawing needs a new size for the `svg` in `h1`.
- **How hard a map is** stands under its name as a small badge: upright Barlow Medium on a slanted, tinted plate with an outline, all in the colour of the level (`.easy`, `.mid`).
- **The room code** is copied by a click anywhere on it. The small sign beside it (two sheets, `assets/hud/copy.png` from `hud.py`) says so and turns into a tick for a moment. Without the picture a click still copies.
- **Names** float over the heroes, in a room only. Your own has a pencil and can be changed by a click. The portraits show initials, or the first two letters of a single word (`src/names.js`).
- **Two players with one hero** stand there as twins, with red names, a red portrait and a red line that says who has to switch. Start is grey until then.
- **What you can do is a list** (`.list` and `.item` in `style.css`, the choosing in `src/ui.js`): Play solo, Host co-op and Join; Start co-op and Leave room; Resume, Sound and Main menu; Play again and Main menu. Only letters, upright, left-aligned and all of one size. They are the only upright Barlow Condensed in the menus: titles, maps, the room code and the waiting line are italic.
- **A grey-white bar marks the chosen item**: from the edge of the window, fading out to the right, and the letters on it turn dark and a little larger. It slides to whatever the mouse, Tab or the arrow keys choose, and Enter does it. One item is always chosen, at first the top one. So the main action needs no size of its own. A guest's list begins without the bar, since leaving is all it offers. While Start is locked the bar is dark and the letters grey.
- **Sound and Controls on the main menu, and Done, stay buttons**: letters on a slanted see-through shape; Done is solid and light. A line under a map's name marks the chosen map.
- **Pause, sound, controls and game over** are one family: a column on the left, the list of keys on the right, clear of the HUD, which stays visible behind them. Sound and controls replace the screen they were opened from (`ui.panel`).
- **Volume** looks like the health bar, one block for every 5%.

## What must keep working in the menus

- **Ids and classes are wired up** in `src/main.js`, `src/ui.js`, and some test pages click them (`#host`, `.hero[data-hero=...]`). Keep `.hidden`, `.soundbtn`, `.map[data-map]`, `[data-volume]` and the ids, or change every user of them.
- **The rules for `button`, `h1`, `h2` and `.screen` are shared** by the menu, pause, sound, game over, dev mode and the "could not load" box. Look at all of them after a change.
- **"Could not load"** must work when nothing else did: no pictures or scripts of the game in it.
- **The main menu has many states**: alone, hosting, as a guest, a full room of five, two players with the same hero (`.clash`), a message above the buttons (`#netnote`), griefing and scrub mode, typing a name. `lobby()` in `src/main.js` switches most of them.
- **Small windows**: everything fits at 1366 x 700 and 1000 x 560 without scrolling.
- **Co-op goes on while you look at the pause screen**, so do not write that the game has stopped.

## Checks

- `tools/bench/run.sh <folder outside the repo> new hud`: `bad` and `errors` must be empty. Also with `miss` instead of `new`. The same for the menus and the names: `run.sh <folder> new menu local`. For the lists, by mouse and keys: `run.sh <folder> new lists local`.
- Look at 1920 x 1080, 1366 x 700 and about 1000 x 560.
- `OLD=HEAD tools/bench/recheck.sh <folder outside the repo>` before a commit.
- Test with silly numbers. The first health bar drew one block per 25 health, and froze the game when a test gave a player a billion. It now stops at 40 blocks.
