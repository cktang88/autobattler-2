---
name: unit-3d-art
description: Design, prompt, implement or review procedural 3D vehicles, weapons, mobility, materials and combat effects. Covers Foundry and legacy meshes, aiming, sockets, performance and visual acceptance against the README artillery walker.
---

# Unit 3D art

1. Play [the README Thunderhead GIF](../../../docs/screenshots/jack.gif) through a full loop. Apply the [Thunderhead standard](../../../docs/3d-units-guide.md#thunderhead-standard) to every prompt, implementation and review. Read the guide for the relevant rig. Foundry is the default. Begin at `src/client/proto3d/foundry/index.ts` and compare `jack.ts`. The older registry and torso builders serve the alternate renderer.
2. Inspect physical references for how the mechanism works. Define one primary role, the load path, moving clearances and the overhead signature. Give each model a design that can exceed the reference on its own terms. Use the guide's concept brief when generating images.
3. Render the production model with Playwright and Chromium from the repository root. Inspect the actual files, including the least flattering crop.

   ```sh
   OUT=/tmp/views node scripts/3d/review.cjs monolith
   OUT=/tmp/combat node scripts/3d/battle.cjs --giants monolith foot
   ```

   Substitute the changed chassis. Omit the names after `--giants` for all Giant and Titan rigs. Use a suitable battle for smaller subjects. Inspect near and tactical views, both teams, motion, firing and recovery. Compare directly against Thunderhead, record the weakest area and iterate. Share the comparison with a reviewer when available.
   For a weapon change, use the [matched-camera drills](../../../docs/research/weapon-response.md). Show a lighter and a heavier gun at the same zoom. Verify every tube through the first flash, casing or beam, wake, direct hit and decay. Check an area hit between moving legs and a shield intercept.
4. Run `npm run typecheck`, `node --test test/foundry.test.ts test/flight-stations.test.ts test/walker-clearance.test.ts test/fire-control.test.ts` and relevant motion, effect and simulation tests. Check triangle counts, frame times, clipping and flicker on near and distant models. For legacy rigs see the additional registry checks in the guide.
5. Run `npm run build:proto3d` and commit the rebuilt `public/proto3d.js` and source map with the finished work. Record what was rendered, how it compares and what remains unverified.
