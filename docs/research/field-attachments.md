# Moving parts at tactical zoom

A Monitor keeps four live gimbals when the camera pulls back. Baking a second set of pads into its distant hull left both sets in the frame because the instance pool retained the full close model for every missing node. The Jackal's scanner had the same problem. Both field models now put the cheaper geometry on the original pivots. The gimbals still roll and pitch independently, and the scanner continues its sweep.

When a model has no separately authored distant part, the renderer reduces a copy of that part's mesh. It keeps the original if a bound moves inward by more than 2.5% of the longest dimension. The close mesh, muzzle locators, collision geometry and transform hierarchy stay intact.

| Starter | Triangles per vehicle at tactical zoom before | After |
| --- | ---: | ---: |
| Monitor | 13,268 | 3,500 |
| Jackal | 4,445 | 2,329 |
| Kronos (Titan) | 14,796 | 10,434 |

## Battle checks

These are triangles submitted across all passes in Chromium with Mesa llvmpipe. Draw calls, visible instance counts and shadow-only counts matched in each pair. Particle counts fluctuate slightly. The software renderer shared the CPU with other jobs, so the table measures rendering work only. Player frame rates require separate measurements on the target hardware.

Both runs use Bastion, seed 5 and a single simulation tick per listed view. The first starts 44 units and stresses the affected parts. The standard 546-unit lineup has neither Monitor nor Jackal, so its smaller gains come from moving parts on other vehicles.

| Lineup | Tick | Camera | Calls | Before | After | Reduction |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| Mixed | 239 | 1× | 490 | 460,628 | 396,176 | 14.0% |
| Mixed | 240 | 2.15× | 681 | 2,306,762 | 1,997,762 | 13.4% |
| Mixed | 241 | 5× | 634 | 2,296,574 | 1,967,052 | 14.3% |
| Mixed | 242 | 11× | 533 | 2,331,939 | 2,222,652 | 4.7% |
| Standard | 351 | 1× | 465 | 910,363 | 891,903 | 2.0% |
| Standard | 352 | 2.15× | 594 | 1,894,481 | 1,884,169 | 0.5% |
| Standard | 353 | 11× | 507 | 2,221,475 | 2,218,599 | 0.1% |
| Standard | 354 | Director | 552 | 2,534,517 | 2,531,049 | 0.1% |

In the mixed 5× frame the hero vehicles used exactly 1,318,808 triangles in both captures. The moving parts visible on more distant vehicles accounted for the savings. In the standard close views the dominant cost is the detailed front rank rendered in both camera and sunlight passes.

Run with Playwright and Chromium available, then inspect each output directory's `stats.json` and matching frames. The shared lineups can change as the game evolves.

```sh
squad='monitor*3,jackal*5,warlord,barrage*4,tankbuster*4'
ARMIES="$squad/$squad" WIDTH=928 SEED=5 TICK=238 PREROLL=28 QUALITY=0 \
  VIEWS=1,2.15,5,11 FRAMES=1 OUT=/tmp/mixed node scripts/3d/battle.cjs bastion

WIDTH=1280 SEED=5 TICK=350 QUALITY=0 VIEWS=1,2.15,11,director \
  FRAMES=1 OUT=/tmp/standard node scripts/3d/battle.cjs bastion

node --test test/rolling3d.test.ts test/jackal3d.test.ts test/monitor3d.test.ts
```
