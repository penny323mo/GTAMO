# First street after confirmation

Player report, 28 December 2026. A fast turn immediately after entering a street can stall. The build 6ff83948 prewarms side views and a car before showing the street. One monitored WebKit pair had a shorter first-turn pause but spent 545 ms longer from confirmation to first frame. The cause and size need repeated timings.

## Requirement and acceptance

Start independent street work as soon as the player commits to a destination. Holding the protagonist request on a cold local origin must leave the renderer, city worker, road kernel, physics, save read and surface assets free to finish. The main menu and standalone character view must not initiate a playable city. Offline installation is an independent browser transaction. Count only resolved stages, keep controls inert, and leave the old slot intact until the first full drawn frame. The character screen still shares the same renderer and lead with the street.

An ordinary failure must expose retry even if another task never resolves. A closing page must dispose of any opened worker, view, lead and maps once, including late results. A suspended page must stay resumable. Preserve current view coverage, material quality, graphics backends, character actions, street data, menus, spawn and progress schema.

## Decision and verification

Keep work in its existing contexts. Start the map worker, WebAssembly and save read in parallel with display and model. Texture capability detection depends on display. Street construction joins the completed inputs. A temporary owner handles rollback up to successful transfer to Game. Keep map work out of portrait creation until the player leaves it.

Use an actual withheld model response and a held service worker on a loopback server to prove the dependency change. Measure the unmodified public bundle and candidate in alternating fresh browser launches separately, with normal installation, no withheld files or GPU call wrappers. Record confirmation to first rendered diagnostics, first turn and input response. Check the same scene and buffer dimensions. Test error, retry, portrait, offline, menu, saved progress and vehicles. Browser timings are not phone measurements.

## Reproduction and changes

On the held-model WebKit run, progress originally stayed at 10% and 11 independent map, mesh-kernel and material requests were missing. The sealed candidate reaches 60% in both engines with all eleven present. The street controls stay inert until the model is released and the first street scene is ready. The error path terminates outstanding map workers and disposes any late textures or character results. A stalled browser decoder may still retain a job until that decoder returns or the document closes.

The build now separates the exact Rapier 0.21.0 WebAssembly from its JavaScript wrapper, retaining the existing dependency. The plugin checks the wrapper, the embedded binary and its standalone counterpart before it can rewrite the initializer. Package drift fails the build. The bundle moved from 6,857,679 bytes of entry JavaScript to 2,751,114 bytes plus 3,082,103 bytes of WASM. Compressing these files individually at gzip level 6 saves 442,800 bytes in total. This is a packaging comparison. It excludes HTTP headers, the rest of the game and host-specific compression.

The glass reflection lookup reuses angles. Procedural furnishings use indexed normals and bounds with the original precision. The [scene checks](../../evidence/scene-build-4189d036921465d3ee4e.json) compare every byte of the 2,097,152-byte reflection and the attribute, index and stored bounds digests of 82 meshes across six areas. There was no change to texture resolution, street extent or geometric detail.

## Installing and upgrading

Cold installation may reuse only content-hashed entry JS, CSS and physics WASM from HTTP cache, subject to byte, URL and MIME checks. A first launch can still overlap with installation and WebKit can download the same file again. The before and after [transfer records](../../evidence/transfer-4189d036921465d3ee4e.json) distinguish this from an update. Two notifications for the same in-flight controller now share one version check.

An update asks only its registration's active worker for the installed release. Validate that manifest, URL, response type, MIME and content digest for each matching asset. Fetch a clean copy for anything unverified. Keep the old page and save alive throughout. In both browsers the update requested seven files. In an isolated damaged cache, replacing one GLB byte and evicting a KTX2 caused precisely those two files to be fetched again. All 64 installed responses were checked in each case. A complete [roll-forward](../../evidence/continuous-4189d036921465d3ee4e.json) includes old and new clients, the settings dialog, transfer of a saved destination, disconnection and resumption.

## Checks to repeat

Use the sealed previous and current dist directories, a fresh output directory for each invocation and the same browser versions for each pair. Set `ENGINE` to `webkit` and `chromium`. Run `tools/hero/start-overlap.mjs` with one dist and `tools/hero/update-transfer.mjs` with both in chronological order. Repeat the latter with `DAMAGE=1`. Run `tools/hero/cold-turn.mjs` with each dist and no load instrumentation, separately on the selected backend and with `GL=1`. Compare [paired timings](../../evidence/launch-cost-4189d036921465d3ee4e.json) within each browser and backend. The event is the click confirming a destination. The first observed frame is a submitted draw. The two orbits use ordinary pointer and keyboard controls. Two-finger traces are a separate test.
