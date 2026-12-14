# Shroom Rush
A cute wave-survival third-person shooter that runs in the browser. Play solo, or in co-op with up to 3 friends.

**Play:** https://jasonthaisy.github.io/shroom-rush/

## Controls
WASD move · Mouse aim · Click fire · Right-click zoom · R reload · Q special · Shift sprint · Space jump · E buy / repair / wake · 1 2 / wheel swap · M mute · Esc pause

## Sound
Use the **Sound** button on the main menu or pause screen to set overall, music and effects volume. M mutes.

## Classes (Q ability)
- Thornguard: Bulwark Charge
- Arrowleaf: Arrow Rain
- Starcaller: Frost Nova
- Quickfinger: Shadow Dash
- Tinker: Buddy Turret

Clear wave 10 to reveal a new land north of the Old Mill.

## Co-op
Choose **Host co-op** to get a 5-letter code, and share it with friends so they can join. Hold E to wake a sleepy teammate.
Players connect directly to each other (introduced by the free PeerJS service), so only play with people you know. Some school or office networks block this.

## Run locally
    python3 -m http.server 8000 --bind 127.0.0.1
Then open http://localhost:8000.

## Dev mode (localhost only)
Press Shift + ` to start at any wave, class and coin amount. Add `?debug` to the address for test keys: K coins, N clear wave, B King Truffle, V Big Slime, J Puffbee, L Snowdrop, O Peekamole, C King Slime. Neither works on the live site.

## Credits
- Character models: "Mini Characters" by [Kenney](https://www.kenney.nl), CC0
- [Three.js](https://threejs.org), MIT
- [PeerJS](https://peerjs.com), MIT (see `vendor/peerjs-LICENSE.txt`)
