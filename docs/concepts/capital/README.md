# Moving gun mounts

[Monolith before and after, with a close study of the foot](monolith.mp4) · [Thunderhead reference](../../screenshots/jack.gif)

[![Monolith walking under load on Sea Bastion](monolith-foot.jpg)](monolith.mp4)

The first two shots follow Monolith through the same step and rotary burst at tick 288. The first camera crops the upper body. The second pulls back to show the full rig. The final shot follows the ankle and heel at higher magnification.

Thunderhead shows the pins at each end of the actuator and a clear break between leg armor and ground pad. The earlier Monolith hid most of the foot behind identical capped blocks with bright rectangular ends. In the new rig the heel lever, clevis, piston, covered forefoot and replaceable pads read separately. Each toe has a service cover with its own fasteners, which stay visible in low side light. The paired feet still overlap in a strict side view. Use the moving view to check the stance.

## Reproduce a shot

With Playwright and Chromium available, run from the repository root. Set `CHROMIUM` to the local executable if needed.

```sh
OUT=/tmp/heavies node scripts/3d/battle.cjs --giants
OUT=/tmp/detail node scripts/3d/battle.cjs --giants monolith foot rifle tank
```

The harness runs a seeded battle against nine Bulwarks to find the first shot of the specified weapon, then replays it through the production field renderer. It records ten ticks leading up to the shot, the firing tick and nine more ticks. Each directory contains the frames and a log of positions, shot IDs and triangle counts. The script checks that the subject moved and fired.

The videos play those 800 × 450 frames at 10 fps, half the simulation rate. They show a representative loadout for each subject. The captures use software WebGL and do not measure hardware frame rate.
