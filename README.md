# Breakout

A crew crime story: a free 3D browser game for phones and computers. Play as Moose, Rico and Officer Reyes in an open city, with story missions, side jobs, cars, boats and planes.

## Play

Open the game's page in a browser. On a phone, turn it sideways. On an iPhone, tap Share, then Add to Home Screen, for full screen.

To run it from this folder, start a small web server (`python3 -m http.server`) and open `http://localhost:8000`. Opening `index.html` by double-clicking does not work for this version.

## Controls

**Phone:** joystick on the left, buttons on the right. Tap a picture at the top to switch character, tap the round map to open it. The three dots hold the rest.

**Computer:** WASD move, Shift run, E use or get in, L or click attack, Q weapon, K crouch, 1 2 3 switch character, M map, Esc pause. The full list is in the game under Controls.

## Files

- `js/game.js` the game, `js/cine.js` cutscenes, `js/music.js` music and radio, `js/touch.js` phone controls
- `js/assets.js` the list of character pictures (`img/`) and voices (`voice/`), downloaded when needed
- `music/` original songs

## Credits

Engine: three.js (MIT). Voices: Kokoro-82M text-to-speech (Apache 2.0). Instruments: FluidR3 GM by Frank Wen (MIT).
