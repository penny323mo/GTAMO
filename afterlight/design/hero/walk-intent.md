# Walking intent, tracked against 8e4cfdc

## Requirement and reproduction

A thumb resting near the centre must leave both feet still. Starts, turns and contextual vaults must reflect the same camera-relative direction. The first sustained low-speed movement and release must remain responsive, including across pauses and place changes. Speed noise must not toggle gait continuously.

The unmodified public build cc3172a147e8f0793c00 on a 113 CSS px pad (38.985 px radius) moves 0.2669 m in idle at 4% forward over three seconds, and 0.2570 m laterally with no turn at 4.8%. Alternating 4.1–4.9% reports 33 changes over 34 trusted Chromium touch events. See touch-1 and evidence/touch-1.log. Unit baselines in evidence/timing.json measure 0.264 m idle slip over exactly 180 ticks. These are browser touch events on desktop and real Rapier / GLB traces. No physical iPhone or human acceptance is claimed.

## Decision and acceptance

- Introduce one radial intent latch in Walker. Start at 9% (~3.51 CSS px), stop below 6% (~2.34 px) and clear on place(). A neutral command translates and turns by zero even with sprint pressed. The same admitted vector drives velocity, turn and vault selection. No delay or fixed time window. Use existing acceleration and deceleration.
- Preserve direct analogue scale at 15%, 100%, diagonal cap, camera-relative direction and keyboard gait. First admitted tick turns. A small deliberate diagonal must work when neither axis alone would pass. The 6–9% band remembers the last intent, not the last vector.
- Physics remains authoritative for action, including direct obstruction. Stabilise the 3 m/s walk/run boundary on deceleration by a 0.15 m/s gap. Assert normal release, jump and wall collision.
- Capture red tests before modifying Walker. Repeat the 105 timing combinations, verify a new sealed build through actual keyboard and trusted touch events, then check type safety and the full existing suite. Camera changes, gesture input mapping, avatar IK, reversal geometry and other modules stay outside this patch.
