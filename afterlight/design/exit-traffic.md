# Keep a door clear until the driver has landed

A clear right-hand exit can become unsafe between the input tick and the last
frame of the 1.56 s saloon animation. A pedestrian can walk up to the driver's
eventual position, stop outside the ordinary pedestrian clearance, and still
pass through the open window. A crossing can traverse it completely.

## Acceptance

- Query the same swept space that admitted the driver's exit. The active
  transition owns its lifetime. A refused exit, a closed-door fallback, a
  motorcycle or a completed or cancelled transition reserves nothing.
- Walkers, crossings, passengers and displaced drivers cannot enter the swept
  space during a transition. Waiting neither advances a hidden path cursor nor
  registers a boarding. Once the space is released, movement can resume.
- An approaching car follows the existing braking rules and avoids the
  reservation on its actual lane, including overtake shifts. Keep unrelated
  traffic moving, including pedestrians and vehicles on other elevations.
- A successful stop eliminates drift for steering and speed endpoints. Keep
  the original input checks and preserve vehicle state on a failed exit.

## Decision

Pass the approved area through the traffic step only for the lifetime of
DoorExit. Keep the collision envelope in car space in ExitSpace, reuse the
traffic braking planner, and bound walking and driving steps at the envelope.
Avoid a timer, static collision proxy, extra parked car, and any mesh change.
