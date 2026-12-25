# The Need for Speed

Alpine downhill racing in the browser, built with three.js and WebGPU. Two courses: the **Streif** (Hahnenkamm Race, Kitzbühel) and the **Lauberhorn** (Wengen).

## Play

Double-click **`start.bat`**. It starts a small local server and opens the game in your default browser. It uses Node.js if you have it and Windows PowerShell if you don't. Nothing is installed or downloaded.

Use a current Edge or Chrome for WebGPU. Without WebGPU the game falls back to WebGL 2. The Graphics line in the menu shows which one is running.

| | Xbox controller | Keyboard |
|---|---|---|
| Steer | Left stick or D-pad | ← → |
| Tuck | RT or A | ↑ |
| Brake | LT or B | ↓ |
| Absorb a jump (hold just before the lip) | X or RB | Space |
| Rewind, training only | LB | Backspace |
| Camera / look around | Y / right stick | C |
| Restart / pause | View / Menu | R / Esc |

A browser only sees the controller after you press a button on it.

## Modes

- **Training**: rewind after mistakes. A missed gate only gives a warning, but that time does not count as a personal best.
- **Qualification**: a clean run under 2:08.00 (Streif) or 2:45.00 (Lauberhorn) unlocks the race on that course.
- **Race**: one run against 14 invented racers. A missed gate or a fall ends it.

## How to be fast

- Tuck whenever the skis run straight. You turn wider in the tuck, so stand up before hard turns.
- Skis lose grip when they get light over a roll and bite in a compression. Turn in the compression.
- Absorb at the Mausefalle, Seidlalm, Hausbergkante and Zielsprung, and at the Russisprung, Hundschopf, Minschkante and Silberhornsprung. Shorter flights keep the skis on the snow, so you can steer and tuck sooner. Holding the button all the way costs a little speed.

## Real crowd sounds

Put recordings into the `assets` folder and reload the page. MP3, OGG, WAV and M4A work.

- `assets/crowd.mp3`: loops and gets louder near the spectators. The game cross-fades the loop and evens out the volume.
- `assets/finish.mp3`: plays once when you finish.

Only use recordings you have the rights to use. `assets/README.txt` is the place to note where they came from.

## The courses

Pick one on the Course line in the menu. The page reloads to build the new mountain. Personal bests and qualification are kept per course.

**Streif, Kitzbühel** (3312 m, 860 m drop). Length, start and finish altitude, section distances and key gradients follow published figures (hahnenkamm.com, Wikipedia, snowplaza.nl). Those gradients are 51 % at the Startschuss, 85 % at the Mausefalle, about 70 % at the Steilhang, Hausbergkante and Zielschuss, and about 2 to 3 % at the flattest point. The gradients in between are fitted so the total drop is exactly 860 m.

**Lauberhorn, Wengen** (4480 m, 1028 m drop). Length, start and finish altitude, the 87 % at the Hundschopf, and the order, altitude, split time and turn direction of the sections follow published figures (lauberhorn.ch, Wikipedia). Section distances are not published. They are worked out from altitude and split time, and the gradients are fitted to the published altitudes. The Alpweg is really about 3 m wide; in the game it is about 10 m between the nets so that it can be raced with a controller.

On both courses, turn radii, cross slopes, gate positions and the surrounding terrain are a reconstruction, not survey data.

## Code

| Path | Contents |
|---|---|
| `src/courses/` | One file per course, as plain data: gradient, turns, widths, ice, gates, splits, scenery |
| `src/track/course.js` | Turns that data into the height field used by both physics and rendering |
| `src/game/physics.js` | Skiing model and timing; constants for grip, drag and landings |
| `src/game/autopilot.js` | Pace ghost, menu demo, steering aid |
| `src/world/`, `src/skier/` | Snow, forest, props, sky, effects, the racer and his poses |
| `src/input/input.js` | Keyboard, controller, vibration |
| `src/main.js` | Start-up, game flow, frame loop |
| `vendor/three/` | three.js r188 (MIT) |

All models, textures and sounds are generated in code, so there are no asset files and Blender is not needed.

**Test:** `npm test` runs the autopilot down every course on every pair of skis and checks drop, gradient, gates and times. It also checks that jumping, absorbing and steering in the air never add energy.

**Deploy:** `deploy/deploy.sh` tests the committed version, publishes it to https://runwayperformance.com:8086/ and checks the live files. The previous version stays on the server in `/var/www/theneedforspeed.prev`.

**Add a course:** copy `src/courses/lauberhorn.js`, change the tables and register it in `src/courses/index.js`. It then appears in the menu. Everything specific to a race is in that file: split names, crowd, banners, forest, buildings, cameras, mountains, and optional extras such as rocks, bridges, a railway or a cable car.
