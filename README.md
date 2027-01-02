# Shroom Rush
A cute wave-survival third-person shooter that runs in the browser. Play solo, or in co-op with up to 4 friends.

**Play:** https://jasonthaisy.github.io/shroom-rush/

## Controls
WASD move · Mouse aim · Click fire · Right-click zoom · R reload · Q special · Shift sprint · Space jump · E buy / repair / wake · 1 2 / wheel swap · M mute · Esc pause

Sprinting lasts 5 seconds and refills in 4.5, after a 1 second pause. If you run out, you can't sprint for 2.5 seconds, and you have to press Shift again.

## Sound
Use the **Sound** button on the main menu or pause screen to set overall, music and effects volume. M mutes. **Controls** on the main menu lists the keys; the pause screen shows them too. In the menus the up and down arrow keys and Enter work as well as the mouse.

## Classes (Q ability)
- Thornguard (125 health, a bit slower): Bulwark Charge. Q gets the wide shield out and shows the way, a click charges, Q again puts it away. Steer it with the mouse: whatever the shield touches is pushed along, slides on when it comes off (a pile more than 3 units deep spills to the sides), and stays stunned until a second after it stops. Solo, it also does damage, once the monster has stopped.
- Arrowleaf (100 health, 35% more damage beyond 12 units): Arrow Rain. Q shows where it will fall, a click lets it rain there, Q again puts it away
- Starcaller (100 health): Frost Nova. Q shows how far it reaches, a click freezes everything in there, Q again puts it away. With little damage, every 10 seconds.
- Quickfinger (75 health, faster): Shadow Dash. Q shows where she would land (up to 10 units away, where the crosshair is, never through a wall), a click dashes there, Q again puts it away. She leaves a decoy that lures monsters. After 3 seconds it bursts: no damage, but everything near it is stunned for half a second and marked for 3.5 seconds. Everyone's shots do 10% more damage to marked monsters.
- Tinker (100 health, wakes teammates in 1.5 seconds instead of 2.5, and at full health instead of half): Buddy Turret. Q shows it where the crosshair is, up to 10 units away, a click places it, Q again puts it away

Clear wave 10 to reveal a new land north of the Old Mill.

## Mystery Chest
Pay 1200 and the chest flips through its guns and the Shield for 4 seconds, then stops on one. Press E again to take it within 10 seconds, before it sinks back. There are no refunds.
The Shield is an item (F puts it on): it takes damage before your health does, up to 100 for every hero, and never grows back. A second one only fills it up again. It comes up as often as a normal gun, and monsters drop it too.
You carry one item at a time. With your hands full, stand next to another one and press E to swap: yours goes to the floor, where it stays for 25 seconds.
There is one chest per map. Now and then (10% of rolls in Shroom Town, 6% in the mansion) it stops on the evil mushroom doll: you get nothing, and the chest vanishes to another spot. Finding it again is up to you. It never goes to a part of the map that is still sealed, but it may be behind a gate you have not bought.
In co-op with **Enable griefing** on, anyone can steal it. With griefing off, only the buyer can take it.

## Maps
Pick a map on the main menu. The map picker (and the Funhouse Mansion) only shows when running on localhost for now; the live site plays Shroom Town.
- **Shroom Town**: the original open village.
- **Funhouse Mansion** (new, test map): a chibi funhouse with stairs, a basement and an upper floor. Start in the Grand Foyer; buy the Courtyard (up the west stairs), the Library (up the east stairs) and the Basement maze (two stairwells) with coins. Only Cotton Candy Sheep appear for now. It has its own music.

## Co-op
Choose **Host co-op** to get a 5-letter code, and share it with friends so they can join. Hold E to wake a sleepy teammate.
Everyone in a room gets a random name, shown over their hero in the lobby. Click yours to change it (16 characters; your browser remembers it, and an empty name brings a random one back). A name you typed is also shown in the game, over your hero and in the messages; with a random one it is the hero's name there. Everyone needs a different hero: in the lobby you can pick any, so you can swap, but the host can only start once no two players have the same. If you join a run and your hero is taken, you get a free one.
Waves grow with the team: more monsters, arriving faster, and tougher bosses. The team size is counted when each wave starts. Monsters arrive near everyone, not just the host, and chase whoever is the shortest walk away.
Players connect directly to each other (introduced by the free PeerJS service), so only play with people you know. Some school or office networks block this.

## Run locally
    python3 -m http.server 8000 --bind 127.0.0.1
Then open http://localhost:8000.

## Economy
`src/economy.js` holds the rules for coins and ammo prices. `experimental` is the default: hits pay nothing, a defeated monster pays 25% more and its coins are split by damage dealt, and ammo costs 500 (1000 for the strongest guns). `classic` is the old economy. Add `?economy=classic` to the address to play it, or change `DEFAULT_ECONOMY` for everyone. In co-op the host's economy counts.

## Dev mode (localhost only)
Press Shift + ` to start at any wave, class, economy and coin amount. In such a run no wave starts by itself: press . when you are ready. Add `?debug` to the address for test keys: K coins, N clear wave, B King Truffle, V Big Slime, J Puffbee, L Snowdrop, O Peekamole, C King Slime. Neither works on the live site.

## Credits
- Monsters, heroes, guns, scenery, effects and the pictures in the HUD: made for this game in Blender (scripts in `tools/blender`); ground and wall patterns are painted in code
- Hero skeletons and animations, and the simple hero models shown if a file is missing: "Mini Characters" by [Kenney](https://www.kenney.nl), CC0
- Fonts: [Barlow and Barlow Condensed](https://github.com/jpt/barlow), SIL Open Font License (see `vendor/barlow-LICENSE.txt`)
- [Three.js](https://threejs.org), MIT
- [PeerJS](https://peerjs.com), MIT (see `vendor/peerjs-LICENSE.txt`)
