# Graphics handoff

Paused on 2026-12-30 at [2d8ba8f9](https://github.com/cktang88/autobattler-2/commit/2d8ba8f9). Start with **Gunship at high elevation**. Leave Thunderhead (`longarm:howitzer`) and the [README firing clip](../screenshots/jack.gif) unchanged. Follow the [unit review instructions](../../AGENTS.md) before editing or judging art.

## Unfinished mounts

- [ ] **Gunship / Viper** (`gunship:ac40,ac40`). The thin drop link under the wing pod hides the far gun in close shots. Test the whole receiver against the turntable at maximum elevation, especially solo AC40 and Tesla. Try a raked gearbox with relief for the breech. Keep the gun fixed to its bearing. No finished Gunship patch.
- [ ] **Drone** (`drone:twinmg`). [Drone draft](drone.patch) wraps the exposed rods in a fork under the sensor keel. Check the forward cheek and sweep the receiver through both elevation stops with twin MG, grenade, laser and rocket fits. Check the underside and wing clearance during banking.
- [ ] **Striker** (`striker:minigun,minigun`). [Striker draft](striker.patch) adds the saddle, hip braces, barrel supports and moving feed. Review the single gun's flat cheek and the paired feed through spin-up and recoil. A pilot build shifted target height by about 0.006 cells. Compare the generated firing data before merging.

Both patches are **unmerged**. They reproduced the saved source files against the checkpoint above. The last edits still need testing. From a clean checkout, inspect one at a time, for example

```sh
git apply --check docs/wip/drone.patch
git apply docs/wip/drone.patch
```

## Next visual checks

- [ ] **Scout and Raider**. Recheck the new tracers at first fire and in flight. Look for Scout's bright turret ring and repeated dense smoke puffs, and Raider's red halo over the opposite AC20. Inspect `heat` and `syncProjectiles` in `FieldView3D.ts`, then `ventBore` and `muzzleFx` in `fx3d.ts`. Both files are under `src/client/render3d/`.
- [ ] **Aegis, Warden, Colossus and Bastion**. Check the flat radar panels and empty foredeck on Aegis, the exposed wheels and track faces on Warden and Colossus, and the overlapping gun outlines on Bastion from above.
- [ ] **Hangar**. Check the Primary and Pair labels after replacing both Riot weapons with Rotary Miniguns. The two-line names clipped the labels in the desktop capture. Check narrow screens too. Recheck [Annihilator at peak charge](../screenshots/annihilator-charge.jpg) through cooldown, and confirm the floor lighting stays stationary through a full rotation.
- [ ] **Roster and performance**. The full close and overhead recording stopped partway through. Reuse the [45 loadouts](roster.txt), one per line. Record a fresh comparison on the current build, then check a large battle at tactical and close zoom with the same seed, camera and resolution. Report actual frame times separately from triangle counts. A 2× hardware FPS gain remains unverified.
- [ ] Refresh the weapon and starter cutouts after geometry settles. Update the README gallery with reviewed footage.

## Reproduce and verify

Run from the repo root with dependencies and Playwright Chromium installed. This records the three priority fits at 40 samples per second. Check the first firing frame in each `stats.json`, then watch the lead-in, recoil and recovery from both views. Add `side` or `tactical` to `VIEWS` for clearance or distant readability.

```sh
OUT=/tmp/mount-review VIEWS=close,top WIDTH=1008 FRAMES=18 SUBFRAMES=2 AFTER=2 QUALITY=1 \
  node scripts/3d/roster.cjs gunship:ac40,ac40 drone:twinmg striker:minigun,minigun
node scripts/3d/muzzle-audit.ts
node --test test/aircraft-service.test.ts test/rotary-drive.test.ts test/weaver-battery.test.ts
node --test test/projectile-launch.test.ts test/projectile-fx.test.ts
```

A clear bore ray can still leave a receiver intersecting the hull. Inspect the moving parts through traverse, depression and recoil. If mount geometry changes, compare the exports from [fire-pins.ts](../../scripts/3d/fire-pins.ts) and [fire-lanes.ts](../../scripts/3d/fire-lanes.ts) with the checked-in pivots, stops and lanes. Both scripts document the commands at the top.

**Checkpoint results.** TypeScript, both builds and 31 projectile tests passed. Weaver's paired rotor clearance and automatic tracer fixes are already merged. The archived patches were excluded from those runs.

- [ ] Run the full suite again on a quiet machine with `node --test --test-concurrency=1 'test/**/*.test.ts'`. Recheck the AI deployment and 120 versus 120 simulation timing tests. The earlier run predates several fixes.
- [ ] After integrating any prototype, run `npm run typecheck`, `npm run build` and `npm run build:proto3d`. Commit the tracked viewer outputs with the verified changes. Retire the corresponding patch and update this checklist.
