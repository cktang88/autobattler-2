# Vehicle design studies

These generated concepts are visual references for the procedural models. The game builds its own geometry. Check each design with the gun facing forward, broadside and back over a rear quarter. A convincing silhouette in one pose can hide an impossible pivot.

| Study | In-game application | Mechanical reference |
| --- | --- | --- |
| [Tracked hulls](tracked.png) | Goliath steps its main gun above flank guns. Lance stows its rear spades on the carriage and carries a separate roof station. Monolith keeps drive exhausts out of the rotating casemate. | [Puma](https://en.wikipedia.org/wiki/Puma_(German_infantry_fighting_vehicle)) for a compact unmanned turret, [PzH 2000](https://en.wikipedia.org/wiki/Panzerhaubitze_2000) for a traversing long gun with a large rear bustle, [Nova](https://starcitizen.tools/Nova) for split track protection. |
| [Walkers](walkers.png) | Give the waist an obvious bearing, let the upper body track over planted feet and leave negative space under the weapon arms. Arachne spreads four contact points around a long rail assembly. | [Remote weapon stations](https://en.wikipedia.org/wiki/CROWS) for independent sight and gun supports. |
| [Aircraft](airframes.png) | On Dreadnought the gun deck steps above the split bow. Keep the drive nacelles on the airframe as the battery rotates. Bomb racks remain fixed. | [Valkyrie](https://starcitizen.tools/Valkyrie) for nacelle spacing and [Idris-M](https://starcitizen.tools/Idris-M) for deck layout. |

The [weapon reference sheet](../../research/weapon-art.md) groups individual weapons by visual analogue. The traverse checks live in [weapons.test.ts](../../../test/weapons.test.ts) and [ammo3d.test.ts](../../../test/ammo3d.test.ts). The former checks the simulation, the latter inspects the articulated render rigs.
