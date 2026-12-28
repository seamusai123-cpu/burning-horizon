# Burning Horizon

A first-person Apache game set in Desert Storm, 1991. Runs in a phone browser and plays offline once it is on the home screen.

## Install

1. Open the game's web address while online and wait for the green "Saved" line on the title screen.
2. iPhone: in Safari, tap Share, then Add to Home Screen. Android: in Chrome, open the menu, then Add to Home screen or Install.
3. Open it once from the new icon while still online. When it says "Ready to play offline", it is.

## Changing the game

Plain HTML and JavaScript, no build step. Two-player code: `js/net.js` connects the phones, `js/duo.js` is the lobby, `js/coop.js` keeps the battle in step (the host's phone runs the enemies). After editing any file, run `python3 tools/build-sw.py` so phones pick up the new version. They download it the next time the game is opened online and switch to it the time after that.

## Credits

three.js (MIT), jsQR (Apache 2.0), QR Code Generator for JavaScript by Kazuhiko Arase (MIT), Saira, Saira Stencil One and B612 Mono (SIL Open Font License). Licences are beside the files in `lib` and `fonts`.
