# Sea Bastion formation review

[Latest battle test](small-review.md#battle-test) · [Earlier recording](fleet-live.mp4) · [All 41 chassis](README.md) · [All 83 weapons](arsenal/README.md)

## Fleet review

The two frames show the same 566-unit battle on tick 265 with 561 units still alive. The first review found the teams hard to distinguish at 1.18×. Blue and copper now cover upward-facing armor on the distant models. The close models keep their narrower identification marks.

| Earlier color treatment | Revised color treatment |
| --- | --- |
| [![Before](fleet-overview-before.jpg)](fleet-overview-before.jpg) | [![After](fleet-overview.jpg)](fleet-overview.jpg) |

The [fleet capture](fleet-live.mp4) moves from 1.18× to 3.5× and 10×. The first frame shows the formations and the final frames show vehicles firing between wrecks. The independent reviewer could separate the teams at the widest view, though individual small chassis were still hard to identify.

The renderer now compacts distant vertex attributes after mesh simplification. For one representative loadout per chassis, 315 of 322 rigid sections shrank. Combined vertex attributes fell from 53,097,720 to 17,746,620 bytes, a 66.6% reduction. This measurement excludes index buffers, textures, close models and instance transforms.

Chromium used Mesa llvmpipe at 640 × 360 with synchronous JPEG capture. The first run of this pass produced 16 distinct frames over 19.02 seconds (0.79 captured FPS). The final run produced 11 over 18.32 seconds (0.55 captured FPS). Both were slow. The video holds each frame for its recorded duration. These runs show a reduction in vertex storage, with no demonstrated speedup. Hardware GPU performance remains unmeasured.

| Final view | Distinct frames | Median triangles | Median capture time |
| --- | ---: | ---: | ---: |
| 1.18× | 4 | 1,500,987 | 1,884 ms |
| 3.5× | 4 | 962,683 | 1,527 ms |
| 10× | 3 | 1,076,976 | 1,312 ms |

## Earlier formation tests

[Wall-clock recording](live-drill.mp4) · [Consecutive simulation steps](step-drill.mp4) · [Vehicle comparisons](#vehicle-comparisons)

Both runs start with a 566-unit matchup including escorts, aircraft, artillery and heavy armor. There are 561 survivors at the first camera position. The camera looks down at the formations at 1.18×, moves to 3.5× and finishes at 10×. The wall-clock capture predates the last Warhulk rear armor pass. The close section of the step capture was rerendered after the rear armor and muzzle timing changes.

## What the recordings measure

The [wall-clock capture](live-drill.mp4) advances the simulation against elapsed time. It holds each rendered frame until the next capture and skips no waiting time. The encoder repeats frames to preserve timing. Chromium used Mesa llvmpipe software rendering at 640 × 360 with synchronous JPEG readback. The run produced 17 distinct frames in 18.12 seconds, or **0.88 captured FPS**. The first pass produced 8 in 20.07 seconds, or **0.35 captured FPS**. Neither run is smooth. These timings include capture overhead and can vary with CPU contention.

| View | Initial median triangles | Revised median triangles | Initial median capture time | Revised median capture time |
| --- | ---: | ---: | ---: | ---: |
| 1.18× | 2,975,037 | 1,428,138 | 3,065 ms | 1,630 ms |
| 3.5× | 2,807,258 | 912,542 | 2,339 ms | 783 ms |
| 10× | 4,235,565 | 1,003,466 | 3,052 ms | 905 ms |

The two runs use seed 5, identical armies, a camera aimed at field coordinates (48, 46) and zoom changes at six and twelve seconds. Each side uses twelve groups per selected starter, except for one Gargantua and eighteen Missile Spires. Recording starts after 265 simulation ticks. Frames land at different simulation ticks. Automatic quality now responds to repeated stalls. The counts include the resulting change in render passes, with fewer shadows and effects under load. A hardware GPU benchmark is still needed.

The [step capture](step-drill.mp4) renders one frame per simulation tick for 96 ticks at quality level 2. Each camera gets 32 consecutive frames. Playback at 20 Hz shows intended motion, projectile continuity and recoil. This clip was rendered offline.

## Vehicle comparisons

[Original design study](fork-study.png) · [In-game close and overhead views](fork-playable.jpg)

Bastion carries two long ion rails over an open center channel. Its rear drums replace the crane in the study. Peregrine carries a rotating projector ahead of the observation dome between its two forward hulls.

[![Bastion and Peregrine on Sea Bastion](fork-playable.jpg)](fork-playable.jpg)

[Line and siege armor](detail-line.jpg) shows Warden, Longarm, Siege Platform, Warhulk and Monolith Hull. Warhulk is shown from behind to expose the cooling and service housings.

[Capital vehicles and walkers](detail-capital.jpg) shows Sky Carrier, Lance Dreadnought, Superfortress, Titan, Bunker Crawler and Warlord.
