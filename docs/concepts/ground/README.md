# Ground-level combat study

![The first firing line shields a tracked column at Sea Bastion](engagement.jpg)

The near wheels, a burning wreck and a hazy firing line give the eye three different distances to read. This is a director frame from a simulation starting with 438 units on Sea Bastion. The test uses custom loadouts and seed 5. The terrain study preceded the subsequent changes to weapons and capital hulls.

## What made the original field look small?

| Reference | Detail worth looking for | Change to the game |
| --- | --- | --- |
| [All Quiet on the Western Front, James Friend ASC](https://theasc.com/article/back-to-the-battlefield-all-quiet-on-the-western-front/) | Tanks emerge through yellow smoke while foreground obstacles hold their dark edges. | The low camera keeps the near rank clear and reduces contrast through the second and third ranks. Each map has its own haze color. |
| [Dune Part Two, Greig Fraser ASC](https://theasc.com/article/expanding-view-dune-part-two/) | During the worm ride, sharper lenses help resolve windblown sand against haze. | Preserve sharp grains at the focus of the action. Fade the close material according to how much ground each pixel covers, including at glancing angles. |
| [Saving Private Ryan, Janusz Kamiński](https://theasc.com/article/saving-private-ryan-cinematography-kaminski/) | Short shutter angles resolve individual fragments in explosions. | Leave sharp, angular spall at the crater edge and separate hard fragments from the soft airborne dust. |
| [Company of Heroes 3](https://store.steampowered.com/app/1677280/) and [Battlefield 1](https://www.ea.com/games/battlefield/battlefield-1) | Sand ripples give way to wheel impressions and reflective bands cross the mud. | Distinguish wheel grooves from broad track shoes. The print breaks on fixed grit, with a pale lip in snow. Dust comes off the running gear. |
| [Deserts of Kharak](https://store.steampowered.com/app/281610/) and [Mechabellum](https://store.steampowered.com/app/669330/) | Long lanes of open soil and familiar pavement features give large machines a scale. | Break up the continuous concrete grid, group chips at damaged joints, and leave quiet stretches between grass and rock clusters. The director looks for openings across the line of fire. |

## In-engine comparisons

The two comparison frames use the same low camera, Tankbuster and Buzzsaw. The revised run gives them a longer approach so their marks are visible. These are 960 × 540 WebGL captures of a staged drive and firing event using the game renderer. The four surface types share the same camera and path.

| Earlier Sea Bastion | Revised Sea Bastion |
| --- | --- |
| ![Original aerial texture with regular crater slabs](baseline.jpg) | ![Worn deck joints, broken stone, tracks and haze](bastion.jpg) |

| Dust Basin | Verdant Plains |
| --- | --- |
| ![Muzzle spill across dry aggregate](basin.jpg) | ![Wind-bent tufts and exposed soil](plains.jpg) |

![Wheel grooves and track shoes through packed snow](steppe.jpg)

## Rendering cost and limits

The aerial material handles the full board. Each biome adds one [packed CC0 data texture](../../../public/assets/maps/relief/README.md) for close inspection. Two rotated UV scales combine tangent normals, height and brightness. Depressions affect gloss and shading. Tyre and tread marks do not change collision geometry. The height channel offsets texture coordinates, so it cannot displace the ground silhouette or dig a trench.

Nearby stones and their soft contacts use two instanced batches. They disappear below 26 CSS pixels per cell, or 42 at the lowest quality. The caps are 1,100 fragments and 430 respectively. Plains can draw one more batch of up to 144 grass clumps. The camera checks up to twelve possible subjects at a cut. Other vehicles can still cross the lens mid-take.

## Firing reference

The [official Mechabellum trailer](https://store.steampowered.com/app/669330/) is edited footage. In the 30 fps sequence around 65.54 seconds, bright darts clear the aircraft by about frame four, flash at contact around frames nine through eleven, and leave a much longer dust wake. Around 95.4 seconds a cannon flash occupies only a few frames while the smoke stays visible. The cut around 94.45 seconds starts with a rifle projectile already airborne, so the full Marksman firing cycle cannot be timed from that shot.

The useful distinction is between a travelling projectile, a pulse, and a sustained cutter. The sniper now leaves a condensation trail along its actual flight and sparks at the real hit. Pulsed optics lose their tails at the aperture. Continuous beams keep a narrow core and share the halo at a common target. These are presentation changes. The simulation still resolves hitscan damage immediately.
