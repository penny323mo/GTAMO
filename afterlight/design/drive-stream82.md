# Drive across the first streamed district and the first render rebuild

Run `tools/hero/drive-stream82.mjs` from the project root. It imports the existing `tools/static.mjs` and `tools/hero/enter-game.mjs`; no game source changes are needed.

```sh
ENGINE=webkit VIDEO=0 BUILD=<20-character-build-id> node tools/hero/drive-stream82.mjs <sealed-stage-root> <new-empty-output-dir>
```

The tool checks the stage manifest and served `index.html` hash. In a fresh browser context it selects New Game, walks with ordinary controls to B1, uses the visible touch interaction to board curb car 6601, waits 14 seconds stationary in that bay for moving traffic, then drives with ordinary keyboard throttle, steering and brake. It never sets a game coordinate, clock, simulation state or collision. Its route follows one-way Rua de Roma east, Avenida Xian Xing Hai toward negative Z, and Rua de Berlim west. The fourth streamed handoff is expected near X 96, Z -229, beyond the resident coverage north edge Z -164. It then brakes and stops.

`report.json` contains the build and script hashes, 82 m crossing, zone changes, local maximum requestAnimationFrame gap around each handoff, global p95/max gaps, 50/100/200 ms counts, buffer and render continuity flags. `trace.json` contains each displayed diagnostic frame, requestAnimationFrame time and trusted input event; `end.png` is captured after the measured drive. On failure, the tool preserves `trace-failure.json`, `failure.png` and a failure report. `valid` means route and diagnostic continuity only. It is not a frame-time or visual acceptance gate.

The probe uses one local browser context at 951 × 669 CSS pixels with device scale factor 3; the observed render buffer may be lower because the game caps resolution. Run alone for timing acceptance. A concurrent local browser or Playwright video recording changes timing. The tool checks canvas visibility, positive buffer, draw calls, triangles, safe camera and loading overlay for displayed frames. A short GPU flicker between observations needs continuous video or device observation. A desktop browser with mobile emulation is not a physical phone.

A previous run without the 14-second yield caught a bus at X 42 and remained behind it; moving to the other side met a parked van. The waiting interval is part of the reproducible gameplay route, not a performance exclusion. The full frame gap summary includes that interval. A future run should report traffic hold time and any route deviation rather than removing those samples.
