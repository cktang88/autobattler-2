# Weapon silhouette reference sheet

The names below are catalogue IDs. The links point to visual references for original models. For fictional weapons the reference is a physical analogue for a particular part of the design. No reference images are shipped with the game.

| Weapons | Reference and what to look for |
| --- | --- |
| mg twinmg hmg | [M153 CROWS II](https://commons.wikimedia.org/wiki/File:M153_CROWS_II_190719-Z-HT454-1216.jpg) and [M2](https://en.wikipedia.org/wiki/M2_Browning). Separate sight on the opposite side from the feed, thin exposed tube and dark moving surfaces. |
| ac20 autocannon twin30 ac40 quad20 | [M242](https://en.wikipedia.org/wiki/M242_Bushmaster). Distinguish the fixed armored carrier from the sliding gun. Separate tubes and vary feed orientation. |
| minigun avenger | [Phalanx](https://en.wikipedia.org/wiki/Phalanx_CIWS). Small, distinct barrels and restrained retaining bands in front of a much larger drive. |
| shotgun flechette grenade firebomb | [M252](https://en.wikipedia.org/wiki/M252_mortar) and [Rh-120](https://en.wikipedia.org/wiki/Rheinmetall_Rh-120). Emphasize bore depth, short thick lips and a stepped transition to the tube. |
| flak heavyflak skyfortress | [Tunguska](https://en.wikipedia.org/wiki/2K22_Tunguska). Air gaps between independent barrels, substantial common elevation cradle. |
| cannon75 cannon twin120 sniper | [CV90120](https://commons.wikimedia.org/wiki/File:CV90120,_MSPO_2007,_photo_2.JPG) and [Rh-120](https://en.wikipedia.org/wiki/Rheinmetall_Rh-120). Low shoulders, long exposed tube and sleeve transitions. |
| gauss lightrail railgun massdriver | [Naval railgun](https://en.wikipedia.org/wiki/Railgun). Keep the launch axis open between parallel rails and put the bulk in the breech. |
| rocketL rockets incendiary mlrs missilebattery swarm | [M270](https://en.wikipedia.org/wiki/M270_Multiple_Launch_Rocket_System). Replaceable packs, recessed closures, lifting points and exhaust clearance. |
| atgm guidedrocket aamissile sam | [Hellfire](https://en.wikipedia.org/wiki/AGM-114_Hellfire) and [Tunguska](https://en.wikipedia.org/wiki/2K22_Tunguska). Exposed seeker or protected tube, separate elevation carriage. |
| cruise tactnuke | [JASSM](https://upload.wikimedia.org/wikipedia/commons/f/fc/Agm-158_JASSM.jpg) and [AGM-86](https://upload.wikimedia.org/wikipedia/commons/d/d0/AGM-86_ALCM.JPEG). Chined forebody, folded flight surfaces, low transport saddle. |
| mortar howitzer barrage siege240 clusterhow doomsday | [M109](https://en.wikipedia.org/wiki/M109_howitzer) and [M252](https://en.wikipedia.org/wiki/M252_mortar). Read the load path from muzzle to trunnions at high elevation. |
| laser twinlaser leech prism | [LaWS](https://en.wikipedia.org/wiki/AN/SEQ-3_Laser_Weapon_System). Deep optical shade, black baffle and smaller tracking instrument. |
| plasma plasmaorb siegeplasma voidlance annihilator | [Hall thruster](https://en.wikipedia.org/wiki/Hall-effect_thruster), [W7-X](https://en.wikipedia.org/wiki/Wendelstein_7-X) and [gyrotron](https://en.wikipedia.org/wiki/Gyrotron). Use annular electrodes, supported compression stages and exposed return lines. Confine glow to the aperture and narrow channels. |
| heatray entropy empcannon gravity slowbeam disarm stungun sonic | [Active Denial System](https://en.wikipedia.org/wiki/Active_Denial_System) and [gyrotron](https://en.wikipedia.org/wiki/Gyrotron). Separate the radiating face from its backing structure. Distinguish the sonic horn from recessed optical heads. |
| tesla arclance stormtower stormcore shockprod | [W7-X magnet assembly](https://en.wikipedia.org/wiki/Wendelstein_7-X). Insulate the poles, tie the coil to its supports and keep the conductors visible. |
| flamer napalm inferno | [Gyrotron](https://en.wikipedia.org/wiki/Gyrotron) service plumbing and [M270](https://en.wikipedia.org/wiki/M270_Multiple_Launch_Rocket_System) pack supports. Match the paired reservoirs to the size of the pilot assembly. |
| bombs heavybomb clusterbombs stunbomb stuncluster empbomb | [Mk 82](https://upload.wikimedia.org/wikipedia/commons/9/93/Mk-82_profile_view_picture.jpg) and [JDAM](https://upload.wikimedia.org/wikipedia/commons/9/98/GBU-31_xxl.jpg). Slender stores with suspension fittings, tapered tails and discrete fins. |
| buzzsaw chainsaw grinder drill | [Bucket-wheel excavator](https://en.wikipedia.org/wiki/Bucket-wheel_excavator). Separate cutting surfaces from the wheel, hub and stationary guard. |
| claw ram hammer titanfist plasmablade | [Excavator](https://en.wikipedia.org/wiki/Bucket-wheel_excavator) and [Hall thruster](https://en.wikipedia.org/wiki/Hall-effect_thruster). Articulated links and worn working edges, with a narrow luminous edge for the blade. |

For a review, compare the same loadout at a shallow three-quarter angle and from above. Check the fixed support, the moving assembly and the muzzle separately. Then compare weapons mounted on the same chassis at a common world scale. Individually framed catalogue renders hide sizing errors.

## Close-up review

The supplied Revenant ballistic Gatling image informed the overhanging rotor guards, separate feed shoe, bent lines and restrained amber status lights. The supplied C7 launcher image and the [Wargames pack screenshots](https://www.gameassetdeals.com/asset/150720/weapons-spaceships-pack) informed the contrast between the exposed faceplate, recessed cells and angular supports. Use the photos in the table for proportions and the game references for readability.

Run `OUT=/tmp/review node scripts/3d/review.cjs avenger missilebattery plasma strider` with Playwright available. Omit the IDs to cover the full catalogue. Inspect the side of the pump for a readable serial between two fasteners, check the circular pivots for visible retaining washers, and look down the launcher for individual dark bores. Check that the tubes on Strider project beyond the wrist at both levels of detail.
