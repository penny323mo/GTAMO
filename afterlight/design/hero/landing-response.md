# Landing load and clearance near parked cars

The 60 Hz Roma route recorded two fully airborne leaps, first walking at 2.2 m/s and then sliding along bay 6601 at about 1.73 m/s. The torso kept facing the parked door while the controller slid at a different angle. Both the original dressed rig and its replacement street skin need a visible landing that does not clip through the car.

## Reproduction before implementation

Replay the two browser traces through tools/hero/replay-landing.mjs with --ground-only for the previous integration. The script uses the saved player coordinates, speed and heading, Roma bay transform, the fixed-step vertical velocity clock and the real skinned vertices in the shoe and shin bands. It reconstructs the flat contact surfaces and this particular parked collider. It does not reproduce camera occlusion, the entire district, creator morphs or device performance. Browser playback is a separate review.

| 60 Hz trace | Hip descent after contact | Ticks below contact by 95 mm | Minimum shoe clearance in flight | Minimum shin clearance under load |
| --- | --- | --- | --- | --- |
| First jump, both rigs | 64 mm | 0 | More than 5 m | More than 5 m |
| Second jump, Long | 97 mm | 2 | −280 mm | −62 mm |
| Second jump, casual | 97 mm | 2 | −317 mm | −73 mm |

The controller cleared the side by over 323 mm. Its maximum vertical displacement was 981 mm, below the 1470 mm car roof. The visible penetration comes from the limb pose. No increase to leap height or capsule displacement is planned.

## Acceptance

* After contact at walking speed, the dressed hips must descend by at least 110 mm at reference height and stay at least 95 mm below the contact sample for 80 ms or more. Both knees must visibly absorb weight, with mean peak flexion above 88°. Preserve bounds for stationary jumps, low drops, wrist speeds and unchanged support thresholds.
* Reproduce a sustained glancing collision on both sides of a rotated parked saloon with both walk-through and release after impact. Shoes and shins on the live skin must clear its oriented volume during takeoff, flight and the loaded step. Exercise short, normal and tall bodies. Do not change controller coordinates, simulation gravity or aiming during an encounter.
* Keep a free jump clear of obstacle corrections. Verify the captured landing through its source, load, planted support and recovery. Review the street replay independently before visual acceptance.

## Approach

Use the measured descent, flexion and recovery of ACCAD Male 2 B18 from the same rights-cleared archive as the locomotion set. The first candidate C19 uses a different pelvis and a 21-joint hierarchy without ToSpine. It was rejected by the existing 22-joint bake assertion. B18 has the same bind hierarchy and segment offsets as the standing calibration. Remap the source interval around first contact to the physical velocity clock. Use the actual ground anchors for landing. Keep the controller in charge of travel and attack bearing, and use the measured tangent of a glancing impact to orient the body. Fit the free arc to nearby solid surfaces where necessary.

## Result on the recorded inputs

B18 keys 71–109 were resampled from the verified BVH, mirrored to line up with the standing left lead and remapped to actual touchdown. The moving leap uses the captured leg chains in free flight, shoulder and arm recovery, torso and pelvis. The contact pass follows the recorded relative descent and preserves the dressed ground anchors. A glancing slide turns the visual stance along the actual tangent. Only a threatened knee, toe box or heel requests a constrained rotation in flight.

The first attempt exceeded the arm sweep limit at 30, 60 and 120 Hz. Retiming the first five load keys to 200 ms kept peak sweep below 3.55 m/s in the existing sprint contact probe. At 60 Hz, both loaded steps reached 188 mm of further descent and 16 ticks below the 95 mm mark. Peak mean knee flexion was 116° and 108°. The second jump cleared bay 6601 by at least 37 mm at the original trainers and 29 mm at the trousers in flight. The alternate casual skin cleared by 15 and 20 mm respectively. Under load its margins were 132 and 101 mm. The casual shoe shell still extends up to 9.6 mm below the Long contact plane. That skin needs separate fitting.

The comparison used traces 90bb4ce3f7ad and 5534ec8d606f (SHA-256 prefixes) with optional street body 5e9ea1e7d45f. Run the tool with each trace and, for the second route, its matching casual GLB. The old route reproduction uses the frozen prior code and --ground-only. The new route includes airborne clearance. Neither a physical iPhone run nor visual acceptance is claimed.
