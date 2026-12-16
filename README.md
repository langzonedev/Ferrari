# Prova · Ferrari Test Drive

**[Play Prova on GitHub Pages](https://langzonedev.github.io/Ferrari/)**

Choose a Ferrari, put in a clean lap and find out where the next car gains time. Prova is an independent, single-player driving game for desktop and touch devices. It includes a searchable archive of **507 named models and variants**, with **six driveable cars** and **28 setups** including standard trim.

[![Prova garage showing the 1987 F40](docs/garage.jpg)](https://langzonedev.github.io/Ferrari/)

## First run

1. Start in the **F40**. Press **Test drive** and hold **W** to leave the line. The gearbox shifts automatically. Tap the steering keys for small corrections.
2. Brake when the guide turns red. The long opening straight leads into a left-hander. Leave the car enough grip to turn.
3. Cross the finish line to bank a clean time. You can keep driving for rolling laps. Crossing the outer kerb, skipping a checkpoint or resetting the car invalidates that lap.
4. Press **Esc** and return to the garage. Fit the **LM brake kit** under **Setup**, or switch to the **458 Italia**. Drive another clean lap.
5. Open **Lap board → Compare telemetry**. Drag the distance slider to see both cars’ speeds every 25 metres. Compare the three kilometre-long sectors, peak speed and peak lateral acceleration. Compare standing starts with standing starts for a fairer test.

![Two simulated standing laps compared by distance](docs/comparison.jpg)

## Controls

| Action | Keyboard |
| --- | --- |
| Accelerate | W or ↑ |
| Brake, then reverse after holding at rest | S or ↓ |
| Steer | A / D or ← / → |
| Handbrake | Space |
| Shift down / up in manual mode | Q / E |
| Cycle chase, wide chase, bonnet and cockpit cameras | C |
| Recover to the road | R |
| Mute or unmute | M |
| Pause or resume | Esc |
| Pause | P |

Touchscreens have steering and pedal controls. Use the pause menu to recover, restart or change settings. Landscape provides the widest view. In **3D view**, drag the car to rotate it and choose a paint finish for the circuit. The garage portraits always show the stock colour.

## The test fleet

| Year | Car | What to try |
| --- | --- | --- |
| 1962 | 250 GTO | Compare two final drives and listen for the earlier upshifts. |
| 1969 | Dino 246 GT | Carry speed through the bends with the light, short-wheelbase V6. |
| 1984 | Testarossa | Try a naturally aspirated flat-12, then the period-inspired twin-turbo conversion. |
| 1987 | F40 | Feel the boost arrive and compare the competition tune, brakes and lighter bodywork. |
| 1995 | F50 | Wind out the V12 and try a stiffer setup through the fast bends. |
| 2009 | 458 Italia | Try the dual-clutch gearbox, shorter gearing and slicks. |

## How it works

- The [driving model](docs/physics.md) runs at 120 simulation steps per second. It models load transfer, tyre grip shared between braking and cornering, gearing, turbo lag, drag, downforce, grade and surface changes. Keyboard steering, stability and clutch assists are built in. Engine, wind and tyre sounds are synthesised.
- [Pista di Modena](docs/track.md) is an original 3 km circuit inspired by Ferrari’s [Fiorano test facility](https://www.visitmodena.it/en/discover-modena/motor-valley/fiorano-race-track-ferrari-test-track). In-game lap times belong to this course.
- [Car specifications and setup sources](docs/cars.md) distinguish published reference figures from tuning estimates. The cars are original approximations modelled in Three.js. The [cockpit instruments](docs/instruments.md) use period layouts with added speed and gear readouts. Neither the models nor their handling are factory validated.
- The [catalogue](docs/catalogue.md) covers 1947–2026, including road, racing and Grand Prix cars. It is a curated history with gaps. Each entry links to a source. A dash indicates a missing value. External links require internet access.
- The [garage portraits and background](docs/garage.md) were made with built-in image generation. The 3D viewer, car thumbnails and driving views use the actual game meshes.

## Install and save

Open the [game](https://langzonedev.github.io/Ferrari/) online and let it finish loading. Use **Install Prova** in Settings when available, or the browser’s install or Add to Home Screen command. The service worker stores the game for offline use. Closing all game tabs and reopening while connected lets a waiting update take over.

Prova requires WebGL 2. If performance is low, try **Settings → Graphics → Performance**. The lap board keeps the fastest clean lap per car and setup in this browser, including its speed trace and 100 m splits. There is no account or online leaderboard. Clearing site data removes local progress.

## Development

Use Node 24 and npm. Run these commands from the repository root.

```sh
npm ci
npm run dev
```

GitHub Pages serves the root of `main`. Build before committing and include the generated `build/`, `public/` icons and `sw.js` with source changes.

```sh
npm run build
npm run check
npm run test:audio
npm run test:browser
```

The browser tests use Chrome through Playwright. They exercise offline startup, touch controls, all six cars, cockpit rendering, gear changes, recovery, two complete scripted laps and telemetry persistence. The scripted driver only issues digital controls. The browser lap test advances a deterministic frame clock. Human testing should focus on steering feel, braking cues and readability on the intended hardware.

## Credits

Independent fan project. Ferrari and its model names and marks belong to their respective owners. No endorsement or affiliation is implied.

The [third-party licences](docs/licences/) cover Three.js, Lucide, Inter, Barlow and Barlow Condensed. The [surface textures](docs/track.md#artwork), [studio lighting](https://polyhaven.com/a/monochrome_studio_02) and [sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) are from Poly Haven under [CC0](https://polyhaven.com/license).
