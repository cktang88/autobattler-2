# Combat motion checklist

For new work, apply the [Thunderhead standard](../3d-units-guide.md#thunderhead-standard) and compare the moving rig with the [README artillery GIF](../screenshots/jack.gif).

[Watch a 438-unit battle](salvo.mp4) · [Watch the running gear and recoil drill](drive.mp4) · [Compare wrecks as they cool](wreck-cooling.jpg)

## Firing and impacts

- [x] Compare ignition, beam width, extinction and lingering contact with frames from Mechabellum.
- [x] Time the hot filament, colored scatter, emitter flare and cooling contact independently.
- [x] Follow moving weapons and targets through recoil. Leave the cooling spot behind on retarget.
- [x] Keep the rail flash distinct from its pressure wake. Produce impacts on pierced hulls.
- [x] Align muzzle and brake plumes with the individual barrel, including elevation.
- [x] Check focus shutters, radiator louvers, reciprocating feeds and missile replenishment.
- [x] Carry heat between shots and vent residual gas as each bore cools.
- [x] Reduce the glare where four Prism branches meet.

![In-game laser, focus, void and rail paths at 33, 148 and 228 milliseconds](firing-cycle.jpg)

The controlled shots use the battle renderer with scripted event times. Focus gets another pulse at 148 ms. The rail shot leaves a wider pressure wake. The sheet records the review build before the last adjustment to the wake near the muzzle.

## Vehicle motion

- [x] Scale hull reaction with chassis mass, weapon weight, elevation and mount offset.
- [x] Check differential track motion, tire rotation, steering and suspension recovery.
- [x] Check a turn, stop and shot on a moving rig. Check recycled rigs for stale heat.
- [x] Keep ground shadows flat when a vehicle rolls or its suspension collapses.

[![Tankbuster and Buzzsaw in a controlled stop and fire drill](drive.jpg)](drive.mp4)

The drill moves two vehicles on scripted paths and triggers one cannon shot. In the recorded state the road wheels and treads stop accumulating distance, the steering returns to center, the barrel cools and the feed advances after recoil. Close views use per-instance shader animation. At formation distance small parts use simpler geometry.

## Damage and persistence

- [x] Compare fresh and cold wreck references by damage type.
- [x] Place damage on the incoming side, drop supports and displace components.
- [x] Separate luminous flame, self-shadowed soot and dispersed smoke.
- [x] Follow kinetic, thermal, explosive and incendiary damage to 40 seconds.
- [x] Settle ejected turrets against the armor after reviewing a landing on the antennas.

![Warden field renders after four different kills](wreck-cooling.jpg)

These controlled tests destroy the same Warden with four damage profiles. The location comes from the final hit direction and vehicle dimensions. Shader displacement and shading form the opening. A released mount follows an arc to an estimated contact height. Debris can intersect other vehicles. The explosive test uses a wider view to keep the ejected mount in frame.

### Damage study

The generated study below guided the choice of hot edges, soot patterns and fallen components. The rows show penetration, a thermal cut and an ammunition fire. Each row pairs fresh damage with the same vehicle after cooling.

![Generated reference showing three types of damage](damage-study.png)

## Battle review

- [x] Review overhead, tactical and close shots in a large engagement.
- [x] Check the charge, impact and decay phases frame by frame.
- [x] Exercise camera movement, shake, resize and map changes on the terrain cache.

[![Bastion engagement at tactical zoom](salvo.jpg)](salvo.mp4)

Two mirrored armies start with 438 units. Custom weapon assignments exercise railguns, Prism arrays and several beam families in one run. The clip follows simulation ticks 392–457 with 354 units still alive at the first cut and 309 at the last. Each frame advances the simulation by 50 ms. Playback shows simulated time. The capture uses the middle graphics setting with shadows and predates the final Prism glare reduction.

## Performance

The lowest graphics setting caches terrain color and depth while the camera is steady. Ground lighting from flashes, water, tracks, wrecks and live units still draw every frame. A padded border accommodates screen shake. Moving the camera rebuilds the terrain normally. The slow drift of cloud shadows over the ground pauses while the cache is in use.

Run the same test on Linux with Chromium and Mesa installed.

```sh
CHROMIUM=/usr/bin/chromium MESA=1 FORMATION=1 FRAMES=12 \
EGL_PLATFORM=surfaceless LIBGL_ALWAYS_SOFTWARE=1 LP_NUM_THREADS=2 \
OUT=/tmp/formation node scripts/3d/battle.cjs
```

### Matched run

Each run starts at tick 265 on Sea Bastion with 566 units deployed. Chromium renders 12 consecutive simulation ticks per view at 640 × 360 after two warm-up frames. Median time includes a synchronous one-pixel readback and excludes simulation, JPEG encoding and file I/O. These results measure serialized rendering on Mesa software GL. Hardware frame rates and performance on higher settings remain unmeasured.

| Zoom | Original median | Current median | Speedup | Original triangles | Current triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Overhead 1.18× | 801 ms | 376 ms | 2.13× | 1,022,521 | 569,712 |
| Tactical 3.5× | 549 ms | 373 ms | 1.47× | 608,705 | 459,956 |
| Close 10× | 804 ms | 755 ms | 1.07× | 611,894 | 393,454 |

[Per-frame results](combat-timings.csv) · Baseline commit `09f381d`.

The final run reached 2× overhead. The close view still took 755 ms per frame at the median despite a 36% drop in triangles. An earlier run with the same close-range detail settings measured 446 ms. Performance varied enough that hardware testing is needed before making a live FPS claim. The overhead geometry change applies only below 1.8× zoom on the lowest quality setting and only to vehicles whose projected span falls below 14 pixels.

- [x] Compare all three views at matched simulation ticks and preserve the raw timings.
- [x] Build the client and standalone viewer and check TypeScript.
- [x] Check gun support across chassis and mobility combinations. Rerun the affected animation suite after correcting the shared tint stream.
The [graphics priorities](../wip/README.md#priorities) track the remaining hardware measurements.
