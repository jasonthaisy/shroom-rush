# The look of the UI

The principles behind the HUD, for anyone who changes a screen: HUD, main menu, pause, sound, game over.
The HUD was redone first and has the owner's approval. The menus still have the old look (brown boxes with thick borders, Trebuchet and Verdana) and should become its siblings.
"Decided" below describes the HUD as the owner asked for it, chose it from three mockups and approved it. "Advice" is a proposal for the menus that the owner has not seen in pictures: show mockups before you build.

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
   | ice blue `#8fdcff` | shield, ability charging, power-ups |
   | gold `#ffcf4a` | coins, an ability that is running |
   | red `#ff6a50` | locked or wrong |

   Perks keep the colours of their shops, as small slanted marks.
6. **Pictures before words, but names stay.** Guns are silhouettes of their real models, abilities are icons that show what happens (Shadow Dash: a runner leaving a faded copy behind). A plain symbol that could mean anything was turned down. The gun's name is still shown.
7. **What belongs together stands together.** The name is under the silhouette and above the ammo; above the silhouette it would be between two guns and could mean either. The ability is beside the ammo, its key under it, the seconds over its icon.
8. **Things keep their place.** Players know where to look. Change the look first, and move something only for a reason.
9. **Smaller than you think.** The first version of the lower half was too big and was cut by a fifth, prompts included.
10. **Show things only when they matter.** The sprint line only while sprint is not full, shield (blue, over the health it protects) only if you have one, `+45` for two seconds after earning it.
11. **Motion is short and means something.** A pop for a new item (0.6 s), a white flash when the shield is hit (0.25 s). Nothing moves for decoration.

## Building blocks

All in `style.css`, from "The HUD" on; the markup is `#hud` in `index.html`, the code `src/ui.js`.

- **Font**: Barlow Condensed, bold italic, in `vendor/`. That is the only cut in the repo. Another cut needs its own file there, from the same open licence; load nothing from other servers.
- **Sizes**: `calc(var(--u) * N)`, where N is pixels on a 1920 x 1080 window. `--u` follows the window, with a lower limit that keeps small windows readable. `--full` is the same without the cut of a fifth for the lower half. Outer margins are 48 at the sides and 42 to 48 at the top and bottom.
- **Colours**: `--ink`, `--soft` (fainter), `--ice`, `--gold`.
- These are set on `#hud` only. To use them in the menus, move them to `:root` (`--u` of the lower half stays where it is) instead of copying the values.
- **Shadow**: every letter has a small dark one and a soft wide one. It keeps grey-white readable on sky, sand and snow. Look at new text on a light and on a dark place.
- **Icons**: one-colour masks made by `tools/blender/hud.py` (see `docs/blender-guide.md`), coloured with `background-color`. `.art` shows an ability or the coin, `.gunart` a gun.
- **Fallback**: without the pictures the HUD shows names (`guns-ok` and `icons-ok` on `#hud`). Anything new needs one too.

## Carrying it over to the menus (advice)

- **The world stays visible.** The menu and the pause screen lie over the live game. Darken it just enough to read, rather than covering it with boxes.
- **A button may look like a button**, because it has to be found and hit, but in this language: lettering, or a slanted see-through shape like the ability tile, with a clear hover, focus and disabled state. One main action per screen (Play, Resume) stands out; the others are quieter.
- **Selected** (hero, map) needs more than a colour: a bright outline as on a ready ability tile, and the rest fainter.
- **Bold italic is for titles, names, numbers and buttons.** Whole sentences, such as what a hero does or the list of keys, are hard to read in it. Use a plain upright font there, or fewer words.
- **Hero cards**: the portraits are the charm of the menu, so keep them large. The cards can use the ability icons of the HUD.
- **Menus are read, not glanced at**, so lettering there may be less see-through than in the HUD.
- **Pause**: the HUD stays visible behind it, dimmed. Keep the two from overlapping.
- **Be consistent**: pause, sound and game over share one look. The title may have more personality than the rest.

## What must keep working in the menus

- **Ids and classes are wired up** in `src/main.js`, `src/ui.js`, and some test pages click them (`#host`, `.hero[data-hero=...]`). Keep `.hidden`, `.soundbtn`, `.map[data-map]`, `[data-volume]` and the ids, or change every user of them.
- **The rules for `button`, `h1`, `h2` and `.screen` are shared** by the menu, pause, sound, game over, dev mode and the "could not load" box. Look at all of them after a change.
- **"Could not load"** must work when nothing else did: no pictures or scripts of the game in it.
- **The main menu has many states**: alone, hosting, as a guest, a full room of five, two players with the same hero (`.clash`), a message above the title (`#netnote`), griefing and scrub mode, and the map picker, which shows only on localhost. `lobby()` in `src/main.js` switches most of them.
- **Small windows**: at 1366 x 700 the old menu did not fit, and the Sound button and the keys were cut off at the bottom. A new one should fit there without scrolling.
- **Co-op goes on while you look at the pause screen**, so do not write that the game has stopped.

## Checks

- `tools/bench/run.sh <folder outside the repo> new hud`: `bad` and `errors` must be empty. Also with `miss` instead of `new`. It covers the HUD only; the menus have no test page yet.
- Look at 1920 x 1080, 1366 x 700 and about 1000 x 560.
- `OLD=HEAD tools/bench/recheck.sh <folder outside the repo>` before a commit.
- Test with silly numbers. The first health bar drew one block per 25 health, and froze the game when a test gave a player a billion. It now stops at 40 blocks.
