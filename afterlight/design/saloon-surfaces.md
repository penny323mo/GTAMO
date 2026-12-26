# Traffic saloon surface revision

## Requirement and reproduction

Follow the same car from traffic into the right-hand driving seat, drive, then exit. In the seated, driving and return views of the original life-02-hail run the backlight is a single plane, the lamp housings are square boxes and the rear identifier resolves to one pale horizontal bar. A closer view must read as the same four-door car at each step, with curved solar glass, articulated door and bonnet lines, an identifiable boot lid, layered wraparound lighting and a wholly fictional raised registration motif.

## Acceptance

- Keep the existing stock key, mounts, chassis, four tyres, steering, right front door, nose, reset and lamp switch. Retain exactly the body, glazing and light draws, no groups or image maps. Keep the existing 15,500 triangle ceiling. Compare the bind-space bounds against the original [-1.073364, 0, -2.195] to [1.073364, 1.459, 2.285] within 6 mm. Require unit normals and normalized finite bone weights.
- Front and rear glass each bow outward at least 30 mm on the mid-height row. Across the six panes use at least eight tint levels, 120 triangles and 64 distinct normal directions. At least twelve glass vertices stay with the right front hinge. Other glass must remain stationary with the door open.
- Each rear lamp must turn around the quarter panel, covering over 140 mm longitudinally and showing at least two separate vertical tiers in rear elevation. Keep the central high stop. Both plate faces must carry several independent light-coloured relief strokes on a dark carrier, attached to the correct skeleton joint. Use a bespoke abstract motif without real locality codes, vehicle identifiers or brand assets.
- Retain actual geometric seams, seals and plate depth. Avoid a new shader, per-car texture, texture atlas, canvas, external assets or a fourth draw. Check shared geometry with independent vehicle poses. Run existing vehicle, street and broader CPU regressions unmodified.

## Design decision

Model the curves in bind space. Use indexed surface vertices across windscreen rows, so vertex normals interpolate across the width. Use restrained frit and colour changes to distinguish the crown, shoulder and edge of the glass. Build the rim, wipers and heater traces against the same parametric curve. Continue sharing one geometry per paint and one skeleton per instance. The graphic is a fictional fleet motif, variants tied to paint rather than unique road registrations. Use the existing front damage blend and door hinge for every adjacent detail. Review offline CPU projections at fixed camera positions and leave actual game renderer, WebGPU, Safari and device approval separate.

## Verification details

The stock key already incorporates paint. The five live palette colours each select a distinct route word from TIDE, MIST, DUSK, DAWN and EAST. The carrier has chamfered depth and a face with a sea-green kite and light strokes offset by 3 mm. A second car of the same colour intentionally shares the motif. No real registration or readable locality code is encoded. Front markings and their carrier move with the nose. Rear markings remain on the chassis.

The six pane grids have 480 triangles and 322 vertices. The mid-row of each windscreen bows outward by 79 mm. The body retains the four existing wheels, seat, driver controls and skeleton, including the original door hinge. The door card, grab handle, driver's glass and door creases use the hinge bone. The two bonnet creases and the two panel cuts are sampled at the exact same depth and damage weights as the metal body. Backlight filaments, seals and the third stop share the same parameterisation as the glass.

The maximum measured per-paint geometry across the five street colours and the standard car is 14,342 triangles and 787,032 bytes of index and vertex buffers. Each on-screen instance retains three draws and shares these buffers for its paint. The original was 10,178 triangles and 579,288 bytes. This adds geometry cost to visible traffic and about 1 MiB for all five paint variants together. No GPU, frame-rate or phone performance claim follows from these counts.

Run `node --test tests/saloon-*.test.mjs tests/actors-vehicle.test.mjs tests/chassis.test.mjs` from the app directory. The new checks follow the actual deformed glass through partial and full door opening, verify every stock colour against the culling sphere, and compare the front and rear glyph shapes. Existing Hail and StreetLife regressions continue to cover ownership transfer and repair.
