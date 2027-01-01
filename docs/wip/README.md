# Graphics handoff

Vehicle prototypes paused on 2026-12-30 at [2d8ba8f9](https://github.com/cktang88/autobattler-2/commit/2d8ba8f9). Start with **Gunship at high elevation**. Leave Thunderhead (`longarm:howitzer`) and the [README firing clip](../screenshots/jack.gif) unchanged. Follow the [unit review instructions](../../AGENTS.md) before editing or judging art.

## Camera and fire checks · 2027-01-01

- [x] **Action Cam** holds each automatic shot for at least three playback seconds and pans and zooms between exchanges. Check the camera button in a match or Playground. In Tug of War, switch between Adaptive and Action Cam. Two local multiplayer clients independently switched views, then returned to deployment. Manual input still interrupts a shot immediately.
- [x] **Hangar** cuts away the roof as the camera rises out of the building. Inspected Specter, Warlord and Hornet at three zooms each and checked the roof reappears on descent.
- [x] **Flamers**. [Compare before and after](../screenshots/torchbug-titan.jpg) and [watch the knee through a stride](../screenshots/torchbug-titan.mp4). The strongest active burn owns one local patch. A shield intercepts the visible jet at its surface. When a close target's torso is out of reach, a ground projector can use a lower, clear firing lane. The suppression and contact cases live in [burn-contact.test.ts](../../test/burn-contact.test.ts).
- [x] **Ground fire** follows the live simulation including silent top-ups, pauses and expiry. A fuel spill no longer digs a crater. The wide dark ring in the clip is painted into Sea Bastion. Check the lighter flame against that ring as the Titan steps away.
- [x] **Crowded battle**. Captured 546 units on Sea Bastion, seed 5, starting at tick 290, at tactical and close zoom and with Action Cam. The test environment uses software rendering. Measure GPU frame times separately before claiming an FPS improvement.

## Status effects on Giants and Titans

[Watch the comparison](../screenshots/status-contacts.mp4) or [inspect the stills](../screenshots/status-contacts.jpg). The left side uses [the previous renderer](https://github.com/cktang88/autobattler-2/commit/d5f26475). Both sides use seed 13 on Sea Bastion. The six sequences run for three seconds each at 20 simulation ticks per second.

| Time | Drill | What to watch |
| --- | --- | --- |
| 0 s | `giant` | The charge stays on the track or grille that received the last bolt. |
| 3 s | `slow` | Four beams hit different plates. Frost follows one active projector until it stops. |
| 6 s | `disarm` | The installed cannon sputters amber. Its two neighboring bays are empty. |
| 9 s | `shield` | A small round disturbs one sector of the field. The covered armor stays dark. |
| 12 s | `mg` | The same gun hits an unshielded leg. |
| 15 s | `critical` | A hot vent appears above the power pack at the rear. |

Run the capture script with Playwright and Chromium. Substitute any drill from the table, or use `stun`, `repair`, `repair-giant` and `overlap`. The output includes JPEG frames and a `stats.json` trace of the subject’s health, status timers, mesh indices, part names and contact coordinates. The capture fails if a live subject gets a whole-body tint.

```sh
CHROMIUM=/usr/bin/chromium OUT=/tmp/contacts node scripts/3d/battle.cjs --status overlap
CHROMIUM=/usr/bin/chromium OUT=/tmp/above TOP=1 TICK=116 FRAMES=1 node scripts/3d/battle.cjs --status overlap
```

At tick 108 of `overlap`, check the receiver, hip and legs as the Titan takes disarm, stun, slow and fire together. Direct repairs share a point with the incoming beam. An aura uses the engine access panel. The shield itself, cloak and overhead indicators still represent the whole vehicle.

[Compare close and overhead shots of all 12 heavy chassis](../screenshots/heavy-status.jpg). Five Aegis units project slow beams while four Raiders fire paired stun guns. Each pair shows different moments in the same battle. Pass any [heavy chassis ID](../../scripts/3d/heavy-rigs.cjs) to `--status` to repeat the test. The capture reports the distance from each attached effect to the moving surface and fails if it reaches 0.0001 world units. It runs that check after timing the draw.

```sh
CHROMIUM=/usr/bin/chromium WIDTH=672 OUT=/tmp/close TICK=17 FRAMES=1 node scripts/3d/battle.cjs --status strategic
CHROMIUM=/usr/bin/chromium WIDTH=672 OUT=/tmp/overhead TOP=1 TICK=31 FRAMES=1 node scripts/3d/battle.cjs --status strategic
```

To check the full roster, sample ticks 18, 32 and 46. The first frame renders one tick after `TICK`. Use the overhead camera for tick 32. All 36 samples showed both shock and frost on the armor. Four also showed an engine leak.

The live armor material has room for one localized reflection per vehicle. A cutter scar owns that channel when present. The separate fire, sparks, arcs and mist still run at their own contact points. Distant formations skip triangle searches. Check detailed attachments again when zooming in.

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

For the [Torchbug drill](../screenshots/torchbug-titan.mp4), use the commands below at the default 40 samples per second. The unarmed Titan advances on the Torchbug. At tick 46 the shooter stops cycling its valve. The camera closes in on the knee as the last parcels land. The renderer writes the ground fire count, remaining burn time, mesh index and contact point to `stats.json` alongside each frame. Inspect the feet, the plate through the stride and the pavement after the fire dies.

```sh
OUT=/tmp/torchbug node scripts/3d/battle.cjs --torchbug
ffmpeg -framerate 40 -i /tmp/torchbug/%04d.jpg -an -c:v libx264 -crf 21 -preset slow \
  -pix_fmt yuv420p -movflags +faststart /tmp/torchbug.mp4
OUT=/tmp/crowd TICK=290 PREROLL=30 VIEWS=1,5.4,director WIDTH=704 QUALITY=1 FRAMES=2 \
  node scripts/3d/battle.cjs bastion
```

The reviewed clip has 374 frames. Frame 152 is the first free of ground hazards after the burst. The same knee carries the burn until frame 336, when damage stops. In the separate [wide comparison](../screenshots/torchbug-titan.jpg), the renderer reported 2,907 active particles before and 93 after at tick 49. This is a two-unit scene. Particle count alone cannot establish a frame rate gain.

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

- [x] The single-worker suite passed all 1,088 tests, including AI deployment and the 120 versus 120 simulation. After refining the ground fire, 84 focused tests passed, including two additional checks for refresh timing and runoff. Both builds and type checking passed.
- [ ] After integrating any prototype, run `npm run typecheck`, `npm run build` and `npm run build:proto3d`. Commit the tracked viewer outputs with the verified changes. Retire the corresponding patch and update this checklist.
