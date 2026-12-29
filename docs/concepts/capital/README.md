# Moving gun mounts

[Monolith before and after, with a close study of the foot](monolith.mp4) · [Thunderhead reference](../../screenshots/jack.gif)

[![Monolith walking under load on Sea Bastion](monolith-foot.jpg)](monolith.mp4)

The first two shots follow Monolith through the same step and rotary burst at tick 288. The first camera crops the upper body. The second pulls back to show the full rig. The final shot follows the ankle and heel at higher magnification.

Thunderhead shows the pins at each end of the actuator and a clear break between leg armor and ground pad. The earlier Monolith hid most of the foot behind identical capped blocks with bright rectangular ends. In the new rig the heel lever, clevis, piston, covered forefoot and replaceable pads read separately. Each toe has a service cover with its own fasteners, which stay visible in low side light. The paired feet still overlap in a strict side view. Use the moving view to check the stance.

## Giant and Titan firing passes

[Watch all 12 heavy frames on Sea Bastion](giants.mp4)

| Start | Vehicle | Primary |
|---|---|---|
| 0:00 | Warhulk | Avenger |
| 0:02 | Leviathan | Twin 240 mm |
| 0:04 | Matriarch | 240 mm |
| 0:06 | Sky Carrier | Avenger |
| 0:08 | Strategic Bomber | 120 mm |
| 0:10 | Superfortress | 40 mm |
| 0:12 | Dreadnought | Siege plasma |
| 0:14 | Citadel | Doomsday |
| 0:16 | Titan | Annihilator |
| 0:18 | Weaver | Annihilator |
| 0:20 | Lance | Mass driver |
| 0:22 | Monolith | Avenger |

## Reproduce a shot

With Playwright and Chromium available, run from the repository root. Set `CHROMIUM` to the local executable if needed.

```sh
OUT=/tmp/heavies node scripts/3d/battle.cjs --giants
OUT=/tmp/detail node scripts/3d/battle.cjs --giants monolith foot rifle tank
```

The harness runs a seeded battle against nine Bulwarks to find the first shot of the specified weapon, then replays it through the production field renderer. It records ten ticks leading up to the shot, the firing tick and nine more ticks. Each directory contains the frames and a log of positions, shot IDs and triangle counts. The script checks that the subject moved and fired.

The videos play those 800 × 450 frames at 10 fps, half the simulation rate. They show a representative loadout for each subject. The captures use software WebGL and do not measure hardware frame rate.
