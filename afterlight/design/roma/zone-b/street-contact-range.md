# Ground contact over the visible range

At the Sun Yat-Sen junction, resident 4062899193 is still drawn at 29.1 m with neither directional shadow nor contact. The saloon, motorcycle and Roma bus lose contact beyond 45 m. Those independent cutoffs are inside the draw ranges of the rigs.

Use the same camera decision as the model for sole and axle stamps. Keep active encounter rigs attached, but omit stamps behind the camera. Preserve the existing support and slope checks, shadow distances, pose cadence, calibrated mounts and player priority. No new render pass. The fixed 500 contact and 180 spill slots must cover active road users even after the player parks many hailed cars.

Reproduce on the actual junction and Roma service at 411 simulation ticks. Check WebGL and WebGPU camera conventions, transitions at both former cutoffs and the last visible metre of each model, as well as culling, encounter retention and saturated parking. Verify the original street and ground tests and type checking.

## Verification

Before the fix the first six reproductions failed. At 29.1 m the resident received 0 of 3 marks. At 45.1 m all three vehicles lacked body contact. A retained encounter behind the camera still received three. A saturated motor list consumed every contact before the active actors were drawn.

The worst active combination uses 20 × 3 resident marks, 9 × 5 traffic marks and 5 for the occupied vehicle, or 110 of 500. On foot the lead uses at most three instead. Ten lit vehicles use 20 of 180 spill slots. Inactive player motors now wait until the active actors finish and before furniture. Their frame-local queue is bounded by the smallest vehicle footprint, three marks, hence at most 167 entries. Encounter animation can persist behind the camera without emitting a stamp.

Eight projection, saturation and lifecycle tests passed. A 1,200-sample Node CPU check of these 110 contact and 20 spill marks after 100 warmup frames used two visible meshes in both cases. Pool update p95 was 0.013 ms on flat ground and 0.245 ms on the Roma contour receiver. This excludes rendering, model updates and the rest of the frame. Browser and physical iPhone timing remain separate checks.
