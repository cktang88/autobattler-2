# Foundry weapon gallery

For new work, apply the [Thunderhead standard](../../3d-units-guide.md#thunderhead-standard) and compare the moving rig with the [README artillery GIF](../../screenshots/jack.gif).

Each row shows two weapons. Each weapon appears at an angle and directly overhead. Open a sheet at full resolution to see the smaller parts.

| Sheet | Contents |
| --- | --- |
| [01 · Machine guns and autocannons](01.jpg) | Drum feeds, rotary clusters, shotguns and cannon mounts |
| [02 · Coilguns and launchers](02.jpg) | Magnetic rails, guided stores and rocket banks |
| [03 · Artillery and optical weapons](03.jpg) | Mortars, howitzers, laser optics and plasma chambers |
| [04 · Projectors and airborne stores](04.jpg) | Pressure feeds, electrodes, gravity and acoustic projectors, bombs |
| [05 · Bombs and breaching tools](05.jpg) | Dispensers, flak guns, mechanical cutters and heavy guns |
| [06 · Heavy weapons](06.jpg) | Missile batteries, siege guns, induction weapons and heavy manipulators |

[![Weapon bench with heavy weapons](06.jpg)](06.jpg)

## How to read the sheets

The bench uses the Three.js weapon builders and Foundry materials under studio lighting. Each assembly is framed separately. The bench scales its length by weapon family so you can compare the shape of the breech, barrel and muzzle. The dimensions of the installed weapons depend on their chassis. See the [battlefield gallery](../README.md) for installed assemblies, including the special forearms, induction towers and underslung launchers.

## What changed after review

- The first bench comparison found four unchanged models and two identical pairs in plan view. The railgun now has external capacitor cassettes. The guided rocket and anti-tank missile use different fins and launch rails. The sniper, barrage and flak assemblies have new housings.
- The second review found a chain ending at the saw’s nose, nearly parallel claw tines and several launchers with identical roofs. The chain now wraps the nose, the jaws converge, and the light rocket, swarm and MLRS launchers expose different arrangements of tubes.
- On the assembled vehicles, Citadel’s rear gun axes sat below the forward turret roofs. Its stern towers are now taller. Landtrain uses staggered firing lanes and taller rear bearings. The empty cars stow their cranes below the line of fire.

Run `node --test test/foundry.test.ts test/ordnance3d.test.ts test/ammo3d.test.ts` to check geometry, forward fire on representative loadouts, ammunition release and the 48 suspension pads on external stores. A distinct set of part bounds catches accidental reuse. It cannot measure how recognizable two models are at gameplay scale.
