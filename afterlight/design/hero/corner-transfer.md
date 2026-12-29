# Recorded corner transfer

## Requirement and evidence

Keep A through E for comparison. F must show an actual directional turn in
the retargeted skeleton, preserve the recorded flat-ground locomotion and
the travel controller's complete trajectory. Use the existing licensed
ACCAD turn windows and the in-place author recordings. No new asset or
second yaw controller. Compare the visible shoulder line, chest, head and
pelvis relative to the displayed body, so rotating the root alone cannot
pass. A planted sole must retain its material points.

The stage 11 E control has identical shoulder yaw, shoulder slope, chest,
pelvis and head orientation on all 54 aligned ±180 degree turn frames
at 60 Hz. The travel controller selects B15/C16, but the actor only reads
the straight clips. The six central forehead vertices on long.glb give
a 40.82 mm maximum one-frame vertical step at 5.4 m/s. On a walking
about-turn the foot 531 mm behind the hip requires 143 mm instantaneous
vertical compensation to meet the ground. The earlier E gates remain
unchanged. Record actual rather than inferred shoe drift and skin height.

## Acceptance

At 60 Hz, pair ±90 and ±180 degree paths from the same stride and speed.
Require the selected B9/B12, C11/C14 or B15/C16 in the skeleton, signed head
lead over 6 degrees in the requested direction, a measurable side-dependent
shoulder line and pelvis orientation after subtracting actual body yaw.
No stale cue after recovery. Repeat at 30 and 120 Hz. Preserve all original
pivot and stop checks, all three body sizes and the direct Walker path.
Require lower maximum forehead steps and check the six central skinned
forehead vertices during walking, sprinting and both cuts. Check against the
ground solver's vertical correction separately from recorded movement.
Do not change the simulation speed, cross-leg prevention or old thresholds.

## Decision

Accept the live GroundTravel clip and phase as optional read-only actor input.
Use the sampled turn in the controller's moving frame. Spread recorded look
lead across the chain before applying world orientation. Keep the source
feet on their current stride clock, then carry load using the real shoe,
including its toe pivot. Resolve the support leg before applying upper-body
FK. The recorded turn must not overwrite an attack, a vault or a jump.

## Integration and observed result

Select F explicitly, use groundResponse='capture' on non-combat ground
movement and pass groundTravel: walker.travel to the actor. A direct Walker
has no recorded turn identifier. It reconstructs direction from the velocity
change and actual body turn. The timing in that case is estimated.
On the selected 60 Hz 1.786 m run, peak visible forehead travel between
adjacent frames is 20.93 mm, down from 40.82 mm. On the walking positive
about-turn the deepest reach correction changes from 142.98 to 62.97 mm.
The 30, 60 and 120 Hz capture sweep passed all 3,024 original pivot and stop
criteria. These are offline poses, not rendered frames or iPhone proof.

The optional direct fallback uses the change in the measured velocity
to distinguish a reversal on entry. This avoids switching from a quarter
turn to an about-turn once the body has already rotated. A slow direct
cut lacks the recorded braking ramp. During recovery the incoming heel
can advance by at most the smaller of the shoe span and the distance
travelled over toe-off. No planted material point is repositioned.
The direct sweep passed 3,024/3,024 at 30, 60 and 120 Hz after this change.
