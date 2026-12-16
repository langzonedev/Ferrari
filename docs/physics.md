# Driving model

Each test starts with the same surface, fuel allowance and tyre condition. A useful first comparison is to drive the F40 twice, once in standard trim and once with the brake kit. Brake at the same marker both times and watch how much speed remains at turn-in. Then try the 250 GTO on short gearing and see where the first upshift falls.

## What changes on track

The [simulation](../src/physics.js) advances in steps of 1/120 second. A car carries forward and sideways velocity plus a yaw rate. Front and rear axles get separate slip angles and grip budgets. Asking for more propulsion or braking leaves less grip available to turn. Pitch changes the force along the road, acceleration shifts load between axles, and aerodynamic forces grow with speed squared. The approach follows the dynamic bicycle model and combined tyre force concepts in [Zhang and colleagues' vehicle dynamics paper](https://ddl.stanford.edu/sites/g/files/sbiybj25996/files/media/file/zhang_2018_avec_0.pdf#page=2).

* The power curve is reconstructed from the available engine peaks. Power uses metric horsepower. A slipping clutch handles launch, and turbocharged cars build boost over time. Shifts interrupt torque, with the shortest interruption on the 458.
* Acceleration uses dry mass plus a fixed 145 kg allowance for driver, fuel and fluids. Drag is inferred from available wheel power near the specified top speed. Gear spacing determines the RPM drop on a shift. A shorter final drive raises engine speed at a given road speed and can make the limiter arrive before the car reaches its usual top speed.
* Low speeds blend into no-slip steering geometry. Reverse uses this geometry and is limited to about 36 km/h. Holding the brake through a stop engages reverse after a short delay. The accelerator brakes a reversing car before selecting first.
* Grass and gravel reduce grip and increase resistance. Kerbs cause a smaller loss of grip. The game samples one surface at the car's centre. It does not resolve each contact patch, surface moisture, tyre temperatures, tyre wear or individual dampers.
* Steering lock decreases with speed. Smoothing, traction limiting and a yaw assist make keyboard taps manageable, even in cars built before electronic stability control. The handbrake permits a much larger slide. In manual mode the clutch remains automatic and the gearbox rejects an over-revving downshift.

Tyre coefficients, boost response, inertia, centre of gravity, shift timing, brake balance and upgrade effects are gameplay estimates. This model supports repeatable in-game comparisons. Real test results depend on tyres, setup, launch technique, vehicle specification and conditions.

## Straight-line checks

These are simulated runs on level asphalt with standard setups and automatic shifting. Times start from rest, without rollout. Distances start when braking is requested on the first physics tick at or above 100 km/h and include pedal response.

| Model | 0–100 km/h | 100–0 km/h | Gear spacing source |
| --- | ---: | ---: | --- |
| 250 GTO | 6.47 s | 49.2 m | [The Car, 250 GTO technical table](https://static1.squarespace.com/static/55b17431e4b07de0642552ee/t/577f278a2994caa7930e609d/1467950997436/1985-00_The_Car.pdf#page=3) |
| Dino 246 GT | 7.24 s | 47.8 m | [1972 SCCA production car specification, standard column](https://sovrenracing.org/wp-content/uploads/2020/03/72pcs.pdf#page=57) |
| Testarossa | 4.82 s | 41.5 m | [1985 owner’s manual, page 13](https://www.iw1axr.eu/manuali_uso/1985%20Owners%20Manual%20Testarossa.pdf#page=14) |
| F40 | 4.13 s | 38.7 m | [Car and Driver, February 1991, US-specification test car](https://s3.amazonaws.com/amv-prod-cad-assets/files/ferrari-f40-archived-test-review-car-and-driverferrari-f40-full-story.pdf#page=7) |
| F50 | 4.00 s | 36.7 m | [1995 owner’s manual, section 1.7](https://www.iw1axr.eu/manuali_uso/1995%20FERRARI%20F50%203ed%20Uso%20Manutenzione%20pages%20181.pdf#page=14) |
| 458 Italia | 3.35 s | 33.0 m | [Owner’s manual, page 27](https://www.rossocorsa.com/wp-content/uploads/2023/03/458italia.pdf#page=27) |

The quoted gearing references supply relative ratios. Overall reduction is estimated from the rated speed and rev limit. Market, race and model-year versions can differ.

## Lap timing

The [timer](../src/timing.js) records cumulative times every 100 metres, in order. The first lap starts from rest. Following laps start as the car crosses the line, so a rolling lap can be much quicker. The timer interpolates the instant of each crossing between physics ticks. Reversing through the line cannot complete a lap. Leaving the allowed surface, skipping a checkpoint or recovering the car invalidates the attempt, and the clock continues until the next crossing.

## Sound

The [engine synthesiser](../src/audio.js) builds a [Web Audio periodic wave](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/createPeriodicWave) for each cylinder count. One complete four-stroke cycle takes two crank revolutions, giving a firing rate in hertz of `rpm × cylinders / 120`. Intake, exhaust and mechanical harmonics change with engine load. Separate channels add tyre scrub, road noise, air movement, turbo spool and throttle lift. All sounds are synthesised locally. No recordings of the individual cars were used.

## Repeating the tests

Run `node --test tests/physics.test.mjs tests/timing.test.mjs` for launch, braking, shifting, boost, reverse, coasting, surface, steering and timing checks. The lap test drives each available configuration using only digital steering and pedal inputs updated eight times per second. It checks that the car crosses the finish and keeps at least a metre between its centre and both road edges. This is an automated driving check. A human playtest is still useful for camera comfort and control feel.

Run `node tests/physics-sound.mjs` with Playwright Chromium or Google Chrome installed to render nine seconds of sound for each car in an offline audio context and check signal levels.
