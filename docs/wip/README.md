# Graphics handoff

Start with the [firing review](../research/weapon-response.md) and [the 45 test loadouts](roster.txt). Leave Thunderhead (`longarm:howitzer`) and the [README firing clip](../screenshots/jack.gif) unchanged. Follow the [unit review instructions](../../AGENTS.md) before editing or judging art.

## Priorities

Updated 2027-01-02. Start here on the next pass.

1. **Live performance.** Profile the 546-unit battle on a phone and a discrete GPU at native resolution after warmup. Log simulation, submission and GPU times separately at overhead and close zoom. The twice-original FPS goal still needs hardware evidence.
2. **Movement balance.** Check short steering reversals in the seed 5 stress battle and seed 77 swarm from the [motion check](../research/field-survey.md#motion-checks). Compare win rates across more seeds, especially for magazine guns against staggered scouts and Kestrel against targets with different footprints.
3. **Remaining films.** The [motion reel](../screenshots/moving-fire.mp4) now includes a full Action Cam artillery take. The continuous 45-chassis reel and full automatic bomber take are still open. Record fresh frames with the commands below. Keep the older published gallery until the new video is verified.

## Current build

- [Three scouts, three shells](../research/field-survey.md#three-scouts-three-shells) compares the old and new Jackal on the same road. Run `node --test test/advance-fire.test.ts` after changes to target selection, weapon timing, braking or shell travel. Check for unwanted stops on easy targets and for overrun against a swarm.
- [Firing on the move](../research/field-survey.md#firing-on-the-move) covers ground acceleration, gun stabilization, aircraft banking, target changes and swarm movement. Run `node scripts/motion-check.ts` to repeat the 14-battle measurement. Check aiming, firing and braking together with the five capture commands.
- Both north-wall matchups now keep the final casualty in frame on side 0 at seeds 5 and 77, in landscape and portrait. The timing changed, so review the last 3.2 seconds of each fight. A visible duel should continue across return fire. The camera can pan from a fresh wreck to a nearby defender.
- [Action Cam comparisons and replay commands](../research/field-survey.md#action-cam) cover formation tracking, the shell path around a walking Titan, bomber impacts and phone framing. Action Cam controls its own angle independently of manual tilt. Replay resets tracking IDs.
- [Simulation and display time](../research/field-survey.md#simulation-and-display-time) covers the fixed 20 Hz clock, display interpolation, pause and catch-up limits.
- The mixed Titan loadout and production mount reviews are in the [weapon study](../research/weapon-response.md). Repeat a close rear shot and inspect the whole breech after any wrist or mount change.

### Record the paired reel

Run from the repository root with Node 24, Playwright Chromium and FFmpeg. The pose check covered 11,880 samples, 366 triggers and 342 projectile launches. It does not replace review of the rendered frames.

```sh
export OUT=/tmp/field-reel
node scripts/3d/field-reel.mjs capture
node scripts/3d/field-reel.mjs check
node scripts/3d/field-reel.mjs encode
unset OUT
```

## Verified camera and fire checks

- **Action Cam** holds each automatic shot for at least three playback seconds and pans and zooms between exchanges. Check the camera button in a match or Playground. In Tug of War, switch between Adaptive and Action Cam. Two local multiplayer clients independently switched views, then returned to deployment. Manual input still interrupts a shot immediately.
- **Hangar** cuts away the roof as the camera rises out of the building. Inspected Specter, Warlord and Hornet at three zooms each and checked the roof reappears on descent.
- **Flamers**. [Compare before and after](../screenshots/torchbug-titan.jpg) and [watch the knee through a stride](../screenshots/torchbug-titan.mp4). Giants and Titans can hold ten local burn sites. Direct streams attach to the struck part, and a change of target leaves the older patches to cool on their own clocks. The strongest active burn sets damage. Adding visible sites does not multiply it. A shield intercepts the visible jet at its surface. When a close target's torso is out of reach, a ground projector can use a lower, clear firing lane. The suppression and contact cases live in [burn-contact.test.ts](../../test/burn-contact.test.ts).
- **Ground fire** follows the live simulation including silent top-ups, pauses and expiry. A fuel spill no longer digs a crater. The wide dark ring in the clip is painted into Sea Bastion. Check the lighter flame against that ring as the Titan steps away.
- **Crowded battle**. Captured 546 units on Sea Bastion, seed 5, starting at tick 290, at tactical and close zoom and with Action Cam. The test environment uses software rendering. Measure GPU frame times separately before claiming an FPS improvement.

## Status effects on Giants and Titans

The earlier comparisons below show how each status first moved off the whole body. Current vehicles can carry simultaneous streams and a history of twelve marks. Each mark rides a moving mesh and cools on its own. Scattered fragments leave smaller marks than the carrier. EMP and stun charges disturb the surface without punching bright holes in it.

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

The [crossfire comparison](../screenshots/crossfire.mp4) uses the [previous renderer](https://github.com/cktang88/autobattler-2/commit/06b6f923) on the left. The two five-second takes put four flamer Scouts, two machine guns, a Slow Beam and a Focus Laser around a moving Titan and then a Matriarch. All 200 frame pairs match on unit positions, health, status timers, event IDs and camera transforms. Check the feet [at 3.2 seconds](../screenshots/crossfire.jpg).

## Mounts and motion

- **Viper, Drone and Striker**. [The production mounts](https://github.com/cktang88/autobattler-2/commit/8588d086) replace the old Drone and Striker drafts. Their history is in commit `3077ce56`. Use `test/viper-mount.test.ts`, `test/flight-yokes.test.ts` and `test/light-forks.test.ts` for the working yokes, feeds and braces.
- **Scout and Raider**. Recheck muzzle alignment and the warm base of each round with `TAKE=muzzle` and `TAKE=exchange`. Compare `mg`, `ac20` and `ac40` at the same span.
- **Aegis, Warden, Colossus and Bastion**. Updated the radar bed, exposed running gear, paired gun mounts and the collar around the Bastion twin 120s.
- **Warlord, Titan, Lance and Monolith**. The loaded arm, waist and elevation pin share the recoil. Compare an empty side with a paired installation using `node scripts/3d/mech-load.ts --all`. The tool estimates mass distribution from model geometry. Torque and the frame's mass contribution are tuning values.
- **Hangar**. Checked the Primary and Pair labels, replacement in occupied slots, top views and cooldown in the Annihilator preview. The work lights stay fixed over the rotating table.
- **Firing line**. Reviewed 81 active weapons at launch and impact, and close and overhead gameplay for all 45 chassis. See [the discharge and contact guide](../research/weapon-response.md) for camera settings, reference films and the capture log format.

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
