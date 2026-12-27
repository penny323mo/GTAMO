# NAPE mini-map · ground agreement

## Requirement and decision
Show the actual clearance from the plaza side of Rua de Roma through the crossing islands to the museum. Use the local ground coordinates already used by the game and the same north-up atlas transform. Both halves are one-way streets with parking on both sides. The 100 western and 63 eastern bay outlines depict the model layout, never live availability or a second traffic lane. Kerbs and bay dimensions are design estimates. Map data © OpenStreetMap contributors, ODbL 1.0. No new imagery, independent field capture or street-view approval is implied.

Draw the pavement below the buildings, then the water, park paths and pedestrian decks. Retain just the two short approach strips on each replaced street. Restore the profiled road, recessed courts, bay rectangles and zebra bands above the surface carriageways and below raised vehicle lanes. Keep the four planted refuges separate. Preserve the real crossing approaches at the side of the plaza without drawing a through-road into the garden. The road crossing by node 4183919159 and the pedestrian span on way 417921689 differ by about 7.8 m. A bridge highlight requires both recorded endpoints and the correct layer.

## Verification
The original radar drew the generic carriageway across the garage recess, missed the parking ranks, lawns and divider geometry, and gave the pond crossings the same stroke as the footpaths. The first four world-space checks reproduced these failures. Later checks caught stale span coordinates and incorrect crossing extents.

Run `node --test tests/roma-radar.test.mjs tests/street-radar.test.mjs` and `npx --no-install tsc --noEmit`. The new checks sample the actual canvas commands from the packaged district. They compare the full bay inventory, kerb bends, four zebra bands, all four refuge lengths, 21 park routes, four park bridges and both museum decks with the physical modules. Keep these comparisons when the ground profiles change. Existing orientation, crop, transition and disposal tests remain authoritative.

## Cost and limits
A chart rebuild checks the viewport and mapped IDs. Only two reusable blocks of static points are retained. Parking fills are batched by type. No scene, traffic, canvas, texture or vehicle state is cached by the helper. A moving 600-step driving trace stays within one chart build. The existing 20 Hz overlay throttle, crop range and disposal remain intact. At phone scale adjacent small slots can visually merge into a row. This is a navigation aid, not a survey or a parking sensor.
