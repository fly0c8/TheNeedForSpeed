# The Need for Speed

Alpine downhill racing in the browser, built with three.js and WebGPU. First course: the **Streif**, Hahnenkamm Race, Kitzbühel.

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
- **Qualification**: a clean run under 2:08.00 unlocks the race.
- **Race**: one run against 14 invented racers. A missed gate or a fall ends it.

## How to be fast

- Tuck whenever the skis run straight. You turn wider in the tuck, so stand up before hard turns.
- Skis lose grip when they get light over a roll and bite in a compression. Turn in the compression.
- Absorb at the Mausefalle, Seidlalm, Hausbergkante and Zielsprung. Shorter flights keep the skis on the snow, so you can steer and tuck sooner. Holding the button all the way costs a little speed.

## Real crowd sounds

Put recordings into the `assets` folder and reload the page. MP3, OGG, WAV and M4A work.

- `assets/crowd.mp3`: loops and gets louder near the spectators. The game cross-fades the loop and evens out the volume.
- `assets/finish.mp3`: plays once when you finish.

Only use recordings you have the rights to use. `assets/README.txt` is the place to note where they came from.

## The course

Length, start and finish altitude, section distances and key gradients follow published figures (hahnenkamm.com, Wikipedia, snowplaza.nl). Those gradients are 51 % at the Startschuss, 85 % at the Mausefalle, about 70 % at the Steilhang, Hausbergkante and Zielschuss, and about 2 to 3 % at the flattest point. The gradients in between are fitted so the total drop is exactly 860 m. Turn radii, cross slopes, gate positions and the surrounding terrain are a reconstruction, not survey data.

## Code

| Path | Contents |
|---|---|
| `src/courses/streif.js` | The course as plain data: gradient, turns, widths, ice, gates, splits |
| `src/track/course.js` | Turns that data into the height field used by both physics and rendering |
| `src/game/physics.js` | Skiing model and timing; constants for grip, drag and landings |
| `src/game/autopilot.js` | Pace ghost, menu demo, steering aid |
| `src/world/`, `src/skier/` | Snow, forest, props, sky, effects, the racer and his poses |
| `src/input/input.js` | Keyboard, controller, vibration |
| `src/main.js` | Start-up, game flow, frame loop |
| `vendor/three/` | three.js r188 (MIT) |

All models, textures and sounds are generated in code, so there are no asset files and Blender is not needed.

**Test:** `npm test` runs the autopilot down the course on every pair of skis and checks drop, gradient, gates and times. It also checks that jumping, absorbing and steering in the air never add energy.

**Add a course:** copy `src/courses/streif.js`, change the tables and register it in `src/courses/index.js`. The menu does not have a course picker yet; it loads the first entry. Split names, crowd, banners and buildings are still placed for the Streif in `src/main.js`, `src/world/props.js` and `src/world/forest.js`.
