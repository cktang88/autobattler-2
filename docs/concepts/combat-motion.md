# Combat motion checklist

## Firing and impacts

- [x] Inspect reference frames for ignition, beam width, fade and contact timing.
- [x] Separate hot filaments, colored scatter, emitter light and afterglow.
- [x] Track the moving weapon and target across continuous fire. Release on retarget.
- [x] Keep rail discharge distinct from its cooling wake. Spark on each hit.
- [x] Align muzzle and brake plumes with the individual barrel, including elevation.
- [ ] Verify charging, vent actuation, cycling and reload motion.
- [ ] Carry heat between shots and vent smoke during cooldown.

## Vehicle motion

- [ ] Scale recoil with chassis mass and offset from the suspension.
- [ ] Check wheel rotation, steering, track motion and suspension recovery.
- [ ] Check motion at normal speed, through stops and after rig reuse.

## Damage and persistence

- [x] Compare fresh and cold wreck references by damage type.
- [ ] Render local impact damage, collapsed supports and displaced components.
- [ ] Distinguish luminous flame, self-shadowed soot and dispersed smoke.
- [ ] Compare fresh wrecks to cooled ones in the game.

## Cost and verification

- [ ] Capture the same engagement at overhead, tactical and close distances.
- [ ] Compare against the 2× frame rate goal and record limitations.
- [ ] Validate builds and simulation, renderer and animation tests.

## Damage study

This generated reference guides the effects work. The rows show penetration, a thermal cut and an ammunition fire. Each row pairs the initial damage with the same vehicle after cooling.

![Generated reference showing three types of damage](damage-study.png)
