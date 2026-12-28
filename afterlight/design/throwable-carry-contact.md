# Street pickup, grip and release

## Requirement

Maintain hand contact from the first motion of the selected prop through the physical release. A rear approach must preserve the selected side of each handle. Retargeting the camera should pivot the player and object together. The item must keep its collision checks, a single launch after 0.4 s and the same NPC target volume.

## Reproduction and decision

Two uncut 25 fps browser recordings of build `baed2284b925e5ad5063` begin at (24, .105, −10.56), select N-can-24.48 and strike resident 1181122989 once for 8. Chromium and WebKit report aim / before throw / release / hit at simulation frames 49 / 56 / 82 / 96 and 49 / 52 / 77 / 92. These are telemetry samples, not video frame numbers. Neither film provides per-vertex data or a physical iPhone run.

The 120 Hz simulation owns the grip. Store the resting orientation and which handle is nearest at pickup. Use the actual mesh quaternion and scale in the skeleton frame. The wrists align with the handle tangent. The remaining arm reach error determines a small trunk adjustment without lengthening bones. The free hand follows its own shoulder. A can stays upright, with finger curvature and knuckle offset fitted to its diameter.

A second tap during the ground reach blends toward the physical release point. When a straight segment would cross the player, follow the two tangents and the intervening arc. A later change of aim turns the carrier and the item over the existing wind-up. Preserve the clipped centre for the release draw, then detach before the next flight tick. No changes to the target proxy, aim selection, gravity, damage or timing.

## Automated acceptance

Run `node --test --test-concurrency=1 tests/throwable-carry-*.test.mjs` with the original throw, encounter and action tests. The regression uses the real GLB, skin weights and indexed prop meshes.

- Check all three player heights (1.55, 1.7856690735 and 1.98 m), three prop types, bin sizes .993, 1 and 1.004, rear and diagonal approaches, ordinary and immediate throws, 30 / 60 / 120 Hz release samples, camera reversals and wall cases.
- Require two-handed offsets under 56 mm, release centre error under 0.01 mm, regular rapid-tap prop displacement under 180 mm per 60 Hz interval, and one selected NPC hit unless blocked.
- Check all 1,571 dominant hand vertices per participating hand and frame. Require a vertex within 10 mm of a true indexed triangle. Check a conservative interior cylinder for the can and inner wall region for the bin. A crate has open handle slots. This does not prove a full nonpenetrating mesh manifold.
- Verify the torso-centre exclusion radius separately for extreme opposite-direction scoops. The actor pose is sampled after simulation. Changing render cadence must leave release timing and landing invariant.

## Evidence boundary

All six new tests failed on the unmodified integrated source. Of 2,106 original hand samples, 36 missed the mesh-distance gate. The updated trajectory produced 2,025 hand samples with zero misses and the largest measured nearest-vertex gap below 0.15 mm. Different pickup timing changes the number of held samples. The deepest sampled intrusion into the conservative can core was 7.1 mm or less. Across 27 turning scenarios, the largest one-frame prop jump fell from 1.131 m to 0.166 m. In 36 extra pivot scenarios the peak was 0.194 m or less.

The combined local regression passed 133 tests and TypeScript. A separate fixed-step matrix selected 825 of 1,026 aiming cases and all 825 gave exactly one hit. An unselected case makes no claim about a hit. NPC collision still uses the gameplay proxy. New browser capture, visual approval and physical-device testing are separate checks.
