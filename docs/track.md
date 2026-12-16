# Pista di Modena

Prova uses a fictional, closed, 3.000 km test course with a 13 m road and 13.2 m of elevation change. Pista di Modena is the game's name for this original layout. It has its own geometry, lap times and scenery. It does not reproduce Fiorano or the Autodromo di Modena.

Ferrari's Fiorano test track opened in 1972 next to the Maranello works. Its combination of varied bend radii, braking zones, elevation changes and quiet rural surroundings helped shape this course. See [Visit Modena's account of the facility and its design](https://www.visitmodena.it/en/discover-modena/motor-valley/fiorano-race-track-ferrari-test-track) and [Ferrari's 2024 annual report](https://cdn.ferrari.com/download/Ferrari_Annual_Report_2024.pdf#page=76).

## What to try

- The pit straight leads into a long left. Use the distance boards on the right as fixed braking references, then compare two cars with the same entry line.
- The tight right around 750 m opens into an uphill acceleration test. Try to unwind the steering before using full throttle.
- The crest around 1.1 km gives way to a downhill bend and compression. Compare how early each car can turn and how much speed you can carry.
- Near 1.75 km a right-hand hairpin tests traction. The final right-left sequence sets up the next lap.

## Simulation and rendering

The layout follows an original closed cubic B-spline. The map, centreline, road mesh, grade, surface edges and barrier tests share a sample every two metres. Distances use plan view. Grade follows a smooth elevation profile that reaches just under 6%. The road has no lateral banking. Kerb bevels and gravel patterns are visual details. Trees, buildings, signs, grass and pit structures are static scenery.

The straight ahead at the start points toward positive Z. Positive yaw and lateral offset mean left. `track.at(s)` wraps distances in either direction. `track.nearest(x,z)` adds the signed lateral offset plus clearances to the asphalt edge and the guardrail. Negative clearances indicate a crossing. Projection and lap closure are covered in [the geometry tests](../tests/track.test.mjs).

## Artwork

The buildings, trees, hills, signs, guardrails, track wear and shadow masks are generated in the browser. The three locally bundled, compressed 1K diffuse textures come from Poly Haven under its [CC0 licence](https://polyhaven.com/license).

- [Asphalt Track](https://polyhaven.com/a/asphalt_track) by Dimitrios Savva
- [Leafy Grass](https://polyhaven.com/a/leafy_grass) by Charlotte Baglioni
- [Gravel Floor 03](https://polyhaven.com/a/gravel_floor_03) by Charlotte Baglioni
