# Light vehicles on Sea Bastion

[Walkers](#walkers) · [Ground vehicles](#ground-vehicles) · [Aircraft and hovercraft](#aircraft-and-hovercraft) · [Battle test](#battle-test)

All 19 size 1 and 2 vehicles appear below. Each row compares the same loadout before and after the rebuild, first from above and then from the side. These are frames from the 3D battle renderer with the camera fitted to each vehicle. Open a sheet for the full comparison. The battle test shows their actual scale in formation.

## Walkers

[![Seven walking frames from above and at close range](small-walk.jpg)](small-walk.jpg)

Raider carries cooling fins behind narrow laser arms. Needle has a low, vented hood over twin cutters. Hunter has a long central rifle with a rangefinder on one side, and Strider carries an open V-shaped radar behind its launcher shoulders. Striker's knees sit outside the launcher rails so you can see its stance from above. The Bunker Crawler has a broad shell and claws. Outrider's four legs extend in an X around an open center.

## Ground vehicles

[![Six wheeled and tracked vehicles from above and at close range](small-drive.jpg)](small-drive.jpg)

Scout's lights sit on the front suspension. Gun Carriage has paired feed drums behind the rotating gun. Warden has swept side shields and recessed intakes, while Aegis carries two long recovery jaws. Longarm leaves an open channel for the howitzer. Riot's dozer blade spans the tracks between articulated cutting arms.

## Aircraft and hovercraft

[![Six aircraft and hovercraft from above and at close range](small-air.jpg)](small-air.jpg)

Delta Wing has a continuous swept edge. Interceptor sweeps forward and Strike Jet carries twin engines behind short wings. The Drone's split optics sit between its rotors. Gunship has a stepped tandem cockpit and twin tail booms. Peregrine's outboard fans leave the central gun clear to traverse.

## Independent review

The reviewer ranked silhouettes by how easily they could be distinguished in the paired views. The five weakest after the first rounds of changes received another geometry pass. Rank 1 is strongest. These are visual judgments with one loadout per chassis.

| Frame | Before final pass | After | What changed |
| --- | ---: | ---: | --- |
| Scout | 19 | 9 | Moved the long lamp forks back to expose the prow |
| Striker | 18 | 6 | Shortened the spikes and moved the knees outward to stop the legs disappearing behind the chassis |
| Strider | 17 | 13 | Gave the radar separate antenna faces and a central spine |
| Gunship | 16 | 11 | Joined the two cockpit sections with an armored sill |
| Raider | 15 | 17 | Opened the cooling fins and added louvers |

The final order from weakest to strongest was **Hunter, Aegis, Raider**, Peregrine, Gun Carriage, Outrider, Strider, Drone, Gunship, Warden, Scout, Needle, Longarm, Striker, Bunker Crawler, Interceptor, Delta Wing, Strike Jet and Riot. The reviewer found no remaining blockers. Hunter's weapon still hides much of its legs at a steep angle, and Raider's louvers stand a little proud of the fins.

## Battle test

[![Three paired battle views with unchanged cameras and ticks](small-battle.jpg)](small-battle.jpg)

The test deploys 566 units on Sea Bastion. The left column uses the code at `1b0aaa5`. The right uses the revised vehicles, distance meshes and shader. Each row has the same camera position, simulation tick and survivors on both sides of the comparison.

| Zoom | Median triangles | Change | Median render time in ms | Change |
| --- | ---: | ---: | ---: | ---: |
| 1.18× | 1,511,918 → 1,020,202 | −32.5% | 1,370 → 800 | −41.6% |
| 3.5× | 931,200 → 609,616 | −34.5% | 708 → 673 | −4.9% |
| 10× | 898,800 → 627,048 | −30.2% | 821 → 769 | −6.4% |

[Individual samples](small-samples.csv) include an intermediate run with the new geometry and the previous shader. The intermediate wide view took 1,397 ms. The smaller differences at 3.5× and 10× fall within the variation between runs. The reduction in submitted triangles was consistent.

Tiny ground vehicles draw in their own batch. Each articulated section keeps its previous mesh if an edge retreats more than 8% of its longest dimension. An earlier experiment removed about half the Interceptor's wingspan, so aircraft skip this extra reduction entirely. Some distant ground units look narrower or darker. The distant shader skips bevel and stamp calculations while retaining the team paint, lighting and metal response. When shadows are off, the renderer checks whether an offscreen vehicle's moving parts can still reach the picture before skipping it.

### Reproduce the fixed views

Run from the project root with Playwright available and Chromium installed. For the baseline, use the same two battle scripts against the source from `1b0aaa5`.

```sh
EGL_PLATFORM=surfaceless LIBGL_ALWAYS_SOFTWARE=1 LP_NUM_THREADS=2 \
MESA=1 CHROMIUM=/usr/bin/chromium FORMATION=1 OUT=/tmp/formation \
node scripts/3d/battle.cjs bastion
```

Chromium used Mesa llvmpipe software rendering at 640 × 360, quality level 3, seed 5. Each angle starts with two warm-up renders followed by five consecutive measured ticks. Timing begins after simulation and ends after a synchronized one-pixel WebGL readback, before JPEG encoding. These short samples exclude initial model construction and shader compilation. Hardware GPU performance is unmeasured.

### Wall-clock playback

[Watch the 566-unit battle](small-live.mp4) · [Earlier recording and test setup](formation-review.md)

This separate run advances the simulation with the clock, switches zoom at six and twelve seconds, and lets the game adjust quality. The recording preserves the stalls. It captured 17 distinct frames across 18.75 seconds, or **0.85 captured FPS**, compared with 0.55 in the preceding fleet recording. Both runs include synchronous JPEG capture on the software renderer. The simulation reaches different ticks between frames, so the fixed views above are better for direct comparisons.
