# Reading a shot in motion

Compare the first flash, the body in flight and the last contact at **one camera scale**. A 0.5 m optical objective and a light gun can each fill the frame in an individual inspection photo. The distinction needs to survive the cut back to the battlefield.

[Compare all five receiver sizes](../screenshots/weapon-scale.jpg) on the Raider, two Wardens, a Leviathan and a Citadel. The impact camera follows the target. The two largest shots detonate at the Titan’s feet.

## What sets the scale

| Part of the shot | Inputs to the renderer | What to look for |
| --- | --- | --- |
| Release | Posed barrel, active tube, aperture, receiver size and energy emitted on that trigger | The crown catches the light. The casing clears it along the actual bore. |
| Flash and recoil | Work per discharge, barrel size, cadence and loaded joint inertia | One scatter cartridge drives a single recoil. Individual rockets light as they leave the rack. |
| Flight | Physical casing or bore, emitted energy, travelled distance and camera resolution | The base of a heavy shell stays bright for longer. A belt shows intermittent tracers with short glints between them. A contrail cannot run back through a barrel. |
| Beam | Fitted objective, receiver, work over a common exposure and live charge | A bright ignition settles to a continuous shaft. Holding the same target broadens the cutter. The lip and ionized air cool after the core disappears. |
| Impact | Energy delivered on this leg, surface type, impact direction and actual splash radius | An armor plate can pit or char. The shield takes the light when it intercepts a round. A ground burst between the feet throws dirt without punching the thigh. |

[Weapon sizing](../../src/shared/weaponsize.ts) distinguishes five receiver classes. W2 and W3 both fit a medium socket. [Ordnance](../../src/client/render3d/ordnance.ts) uses the installed class, its position in the caliber and weight band, and the weapon's own caliber setting. Moving the gun to another chassis preserves its receiver class. The fitted muzzle opening constrains the jet and the metal projectile.

The fitted diameter also sets how much steel absorbs heat from a trigger. A seven-barrel rotor shares the heat between tubes. The same gun fires in the same order at every upgrade level. [Liner response tests](../../test/liner-response.test.ts) sample the heat the renderer sends to the material after three seconds. The custom Thunderhead slide retains its original response.

The simulator passes the shot's output before the victim's armor, shield and remaining health reduce the damage. This keeps a shot at a nearly destroyed vehicle as bright at the muzzle as a shot at a fresh one. Secondary contacts use their own falloff. Scatter weapons share the launch event and retain individual pellet energy in flight. The six Barrage rounds leave three liners in pairs. Cluster munitions have a separate carrier and submunitions.

[Beam diameter](../../src/client/render3d/beamGauge.ts) rises with emitted work to the power 0.435 and includes a small readability floor. The 200 ms reference interval makes sustained output comparable across different tick rates. A pulse uses its whole discharge. Fitted apertures affect the actual shaft width. The channel samples the live lock between damage ticks, counting its gain once. Bright core, heated lip, afterimage and contact sparks have separate lifetimes. A cooling trace with zero shaft energy is no longer firing.

[Impact sizing](../../src/client/render3d/impactScale.ts) keeps the visible flash, entry mark and damage radius separate. A heavy rotary gun can throw a broad spray of gas while leaving a sequence of small marks. Electrical charges discharge on the surface. A mortar can stun a crew and still leave a physical entry mark. Tactical circles show the simulation radius and fade at low angles or close range. Condensation and dirt follow the pressure front independently.

## Visual references

- [CNC plasma cutting](https://commons.wikimedia.org/wiki/File:CNC_Plasma_Cutting.ogv) shows a steep startup between 4.607 and 4.657 seconds. Around 28.907–29.107 s the white source contracts. The orange edge persists briefly and vapor remains at 30.757 s. Watch the linked footage at frame speed to separate these events.
- [Remote fibre laser welding at WMG](https://commons.wikimedia.org/wiki/File:Remote_Fibre_Laser_Welding_WMG_Warwick.ogv) shows local light catching nearby edges at 4.5 s. Sparks still travel after the source switches off.
- [Xenon discharge](https://commons.wikimedia.org/wiki/File:Xenon_Flash_Wiki.ogv) and the [VLT launch telescope](https://commons.wikimedia.org/wiki/File:One_of_the_launch_telescopes_for_the_VLT_Four_Laser_Guide_Star_Facility.jpg) informed the short ignition peak and the depth of the aperture. The colored shafts and electrical arcs are fictional visibility cues.
- [Industrial arms](https://commons.wikimedia.org/wiki/File:BMW_Leipzig_MEDIA_050719_Download_Karosseriebau_max.jpg), [M230 mount](https://commons.wikimedia.org/wiki/File:M230_chain_gun.jpg) and [rotary assembly](https://commons.wikimedia.org/wiki/File:Vulcan1.jpg) show where a load passes into its support. See the [weapon reference sheet](weapon-art.md) for individual families.
- [Payload center and inertia](https://www.universal-robots.com/manuals/EN/HTML/SW5_20/Content/prod-scriptmanual/G5/set_target_payload.htm) and [Modern Robotics on the mass matrix](https://modernrobotics.northwestern.edu/nu-gm-book-resource/8-1-3-understanding-the-mass-matrix/) informed the joint response. The game approximates the mass distribution with uniform-density geometry and tuning values for frame mass and torque. It does not simulate the complete internal drivetrain.

## Repeat a comparison

Run from the repository root. The recorder uses a legal installation, live simulation events and the production Three.js view. Frames are sampled at 60 Hz relative to the first trigger. Set `TIMING=hit` or `TIMING=kill` to move the reference frame. Negative samples must fall within the battle.

```sh
export CHROMIUM=/usr/bin/chromium
guns="ac20 cannon75 cannon siege240 doomsday"
OUT=/tmp/release WIDTH=816 QUALITY=1 SPAN=6.5 CLEAN=1 TAKE=muzzle SAMPLES=0,4 \
  node scripts/3d/beam-drill.cjs $guns
OUT=/tmp/strike WIDTH=816 QUALITY=1 SPAN=6.5 CLEAN=1 TAKE=impact TIMING=hit SAMPLES=7 \
  node scripts/3d/beam-drill.cjs $guns
OUT=/tmp/barrels TAKE=muzzle SPAN=7 SAMPLES=0,2,4,8 \
  node scripts/3d/beam-drill.cjs mg minigun cannon75 cannon twin120 siege240 doomsday
OUT=/tmp/flight TAKE=exchange SPAN=30 SAMPLES=4,9,19 \
  node scripts/3d/beam-drill.cjs ac20 autocannon ac40 avenger cannon75 cannon siege240
OUT=/tmp/contact TAKE=impact SPAN=11 TIMING=hit SAMPLES=-1,0,3,9,25 \
  node scripts/3d/beam-drill.cjs barrage clusterhow empbomb stuncluster firebomb
OUT=/tmp/firing-line WIDTH=540 QUALITY=2 TAKE=muzzle SPAN=5 SAMPLES=0,3,7,14 \
  node scripts/3d/beam-drill.cjs --arsenal
OUT=/tmp/impact-line WIDTH=540 QUALITY=2 TAKE=impact SPAN=6 TIMING=hit SAMPLES=-2,0,3,9,18 \
  node scripts/3d/beam-drill.cjs --arsenal
```

Use `--all` for the optical, electrical and rail fixtures. `--arsenal` covers the 81 active weapons. Try `TAKE=overhead`, a second `HULL`, a different `LEVEL`, and `QUALITY=3` to check the cheaper renderer. Each weapon directory contains JPEGs and a `stats.json` with muzzle coordinates, the active tube, aim direction, aperture, channel width and intensity, contact positions and persistent marks in local and world coordinates. A ground hit can have zero armor marks.

Inspect `casings` for the diameter and length of each submitted projectile, and `traces` for ribbon half-widths, lengths and core parameters. These arrays include return fire. A tracer can have several layers. For a direct beam, check `surface.gap` against the nearest moving triangle and `surface.inside` for occlusion by a nearer part. Shield hits and through-shots intentionally end away from the armor.

To reproduce [the Titan tracking a Warlord](../screenshots/annihilator-lock.mp4), use the following settings. The pre-roll includes approach, first contact and uninterrupted focus. A distant reserve keeps the simulation running after the target falls.

```sh
OUT=/tmp/focus WIDTH=1280 QUALITY=1 TAKE=exchange SPAN=39 TARGET=warlord:,cannon,cannon \
  TIMING=kill SAMPLES=-180:90 YAW=-1.76 LOW=.58 PUSH=1.10 ORBIT=.44 CLEAN=1 \
  node scripts/3d/beam-drill.cjs annihilator
```

`ORBIT` is the total turn in radians about the chosen yaw. `PUSH` is the final zoom multiplier. `LOW` blends toward the low Action Cam angle. `CLEAN=1` hides the HUD for filming. These options only affect the recording lens.

In this run the Warlord falls at 85% charge. The 129 live target samples before the kill all hit the same moving plate. The shaft widens from 0.288 to 0.480 map cells. The final three lit frames carry the cut into the rupture. Heat Ray, Slow Beam, Leech and Entropy also keep feeding the same contact while the mount can reach it. The [contact tests](../../test/status-patch.test.ts) replay the paired trigger and damage events and check that the next lock can choose fresh armor.

Use `node scripts/3d/mech-load.ts --all` to inspect neutral weapon centers, offsets about the elevation pins and estimates of yaw and pitch inertia. Repeat with `--far` for the tactical geometry. Always watch the recoil and the recovery on a moving target as well.
