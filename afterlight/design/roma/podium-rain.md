# Podium rain shelter

## Requirement

From the raised drop-off camera, rain cannot fall through the opaque podium.
Keep rainfall visible beyond the edge, on the pool terrace above the slab,
and wherever the installed district has no registered roof. A dry camera
position must not switch off the weather for the whole view.

## Acceptance

- Reproduce the night lens at (-1005.9, 5.02, -205.12), looking towards
  (-1027, 8.35, -207.7), 57° vertical, 1060 × 636, after the first five
  four-frame wet views. Count projected streaks with a clear segment to the
  eye and a vertical hit on the actual hotel shell. None may remain below
  the slab. Distinguish exterior foreground rain from covered rain.
- Keep the same seeded 1,450 streaks in exposed air, including exact descent
  at 13 m/s, wrap at 17 m, 0.46 m streak length, intensity, and the existing
  dry-state pause. Compare each endpoint with a parallel unsheltered run
  after exiting cover, changing zones and re-entering the rain.
- Exercise a concave boundary, a glancing edge, a roof intersecting a
  streak, overlapping slabs, an elevated eye above the roof, a dry frame
  and a partial storm. Never let stale shelter survive a district change.
- Keep one preallocated line buffer and one batch. No per-frame scene walk,
  mesh raycasts, geometry construction, extra render passes or textures.
  Raycasts belong in the verifier only.

## Decision

The checked hotel plan supplies the metric world ring used to build the
solid lower cap. Register it with its actual elevation on the model's group
during construction. Collect mounted roofs when Sky binds the next street.
During rain, clip only affected streaks in world space and continuously
advance their hidden phases. Use a cheap area reject before fine edge tests.
This protects the spaces below the slab. It does not infer roofs from
building names, locations, lighting, or arbitrary radii.

## Scope

The first registered slab is the continuous podium deck. Higher roofs,
separate peripheral awnings and other districts require their own geometry
registrations. This test covers precipitation and does not certify street
survey fidelity, gameplay frame rates, physical iPhone support, or splashes.

## Evidence · 2026-12-28

The original geometry and unfiltered renderer failed the arrival test with
99 eye-visible, roof-covered midpoints. The revised hotel has more opaque
soffit detail. Replaying the **same revised hotel** with the seeded rain
field unbound and then bound at the same instant gave the following counts.
The camera and matrix checks use the runtime model and visible meshes.
They do not claim a rendered pixel count.

| Arrival view, twentieth wet tick | Unfiltered | Sheltered |
| --- | ---: | ---: |
| Fully exterior segments | 239 | 239 |
| Midpoints in the plan | 1,208 | 0 |
| Midpoints in the plan and frustum | 212 | 0 |
| Above test plus clear sightline and vertical hotel hit | 91 | 0 |

Seven input streaks crossed the footprint border. Three had an exterior
midpoint but a sheltered high tail. The test compares all endpoints of the
239 completely exposed streaks against the open-air simulation. The first
unfiltered leak at (-1017.149, 9.320, -207.041) had an overhead hit at
10.913 m in the revised mesh.

A dry unload followed by rain before the next district bind initially
retained a removed roof (1,738 of 2,900 vertices). Invalidating the
registration revision on removal restored all 2,900. Twenty alternating
wet/dry removal and reparenting cycles preserved positions exactly. The
registration snapshot is cleared at each street bind and on sky disposal.

Run from the integrated application root:

```sh
node --test --test-concurrency=1 tests/podium-rain.test.mjs tests/yoho.test.mjs tests/yoho-approach.test.mjs tests/roma-daylight.test.mjs
./node_modules/.bin/tsc --noEmit --incremental false
```

All 19 targeted checks and the type check passed. The actual hotel test
requires its registration in `createYoho` and the shared `podiumDeck`
export. Route a different scene through `Sky.use` after installing its
model groups.

### Cost boundary

On Node v26.7.0, arm64, the processor-only rain step used 1,450 seeded
streaks, a fixed 1/60 s step, four warm-up batches and 20 rotated batches
of 240 updates per case. Times below are median batch means. The moving
case offsets the incline eye's x by 23 × sin(tick/90) m. No draw submission
or GPU timing is included.

| Case | µs per update |
| --- | ---: |
| Previous position update | 5.14 |
| No roof registered | 5.44 |
| Distant registered roof | 5.44 |
| Stationary arrival incline | 41.29 |
| Fully sheltered | 39.69 |
| Moving across edge | 44.01 |

The additional phase store is one 34,800-byte Float32Array. The output
remains one shared preallocated BufferGeometry and a variable draw range.
No Safari or hardware frame-rate claim follows from this microbenchmark.
