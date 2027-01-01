# Reading a battle at three distances

A clear shot starts with **where the weight goes**. On the tactical camera, follow a squad across the field. At turret height, watch the gap between a tyre and its wake. At the end of the exchange, follow the last barrel, the falling frame and the smoke after the light goes out.

## What changed first

| Priority | Problem in the replay | What to watch |
| --- | --- | --- |
| 1. Contact | An unmoving plane under the army and a dark spot under each vehicle gave few clues to weight. | On a crest, wheels load the downhill side. A walker compresses the ground under each shoe. Tracks throw material from the end that lifts out of the rut. |
| 2. Depth | The skyline and the center of the battlefield had similar contrast. | Turn through the sun on Frost Steppe. Individual ridges disappear into the haze at different distances. Snow crosses the foreground and disappears behind the hull. |
| 3. Scale | The same flash, smoke ball and ground mark could signal very different events. | A light hit leaves a hot patch on the actual plate. A heavy walker buckles, reaches its stops and transfers its weight to the road. A later explosion can light the smoke again. |
| 4. Fire control | A low drone could fly through a turret and a bearing could jump from a retreating target straight to the next one. | Watch an aircraft cross the ground column. Both sides compensate for its climb. The firing barrel holds its solution through release, then slews toward the next contact. |
| 5. Camera | Tight tracking sometimes lost the top of a walker or let the landscape hide the action. | Automatic shots last at least three playback seconds. The view moves through the engagement, keeping clearance for the lens and the subject. Manual input still takes over immediately. |

### Light, weather and ground

[![Twelve camera views in four environments](../screenshots/field-weather.jpg)](../screenshots/field-weather.jpg)

Read down the left column first. Compare how the same detonation lights the snow on Frost Steppe and the grass on Verdant Plains. In the next two rows, look for backlit dust around the column in Dust Basin and for the walker silhouetted by the Sea Bastion gate.

[Sea Bastion](../../src/client/proto3d/deckReflection.ts) reflects visible armor and hot flashes in wet concrete. Watch rain rings break up a reflected foot. Reflection strength falls with surface roughness and viewing angle. Close, high-quality views use the rendered color and depth buffers. Objects outside the frame have no reflected detail. The low-cost views retain sky and surface lighting.

On the other maps the [same triangles](../../src/client/render3d/fieldSurface.ts) supply road height for the camera, running gear, attached effects and ground picking. The playable surface is shallow, with deployment aprons kept level. The underlying combat grid and pathfinding remain flat. One cell represents five metres. The [distant ranges](../../scripts/gen-skyline.py) have their own slopes, deposits and shadows. They rotate with the light for an opponent viewing the same field.

The low lens adds depth-dependent softness, a small colored fringe at bright edges and horizontal scatter around a strong source. At tactical zoom the priorities are clean paint separation, accurate shadows and the ability to read a formation. The near weather layer switches off there.

### Contacts and flight

The [armor sight](../../src/client/render3d/plateTarget.ts) compares physical heights. When a ground shooter is at least 69% as tall as its target it first seeks a thick central section. The initial sight height is around 70% of a walker's height or 52% of a vehicle's, adjusted for the bearing. A shoulder covering the chest takes the hit. An open cradle gets another sightline. When the center is out of reach, the gun checks nearby exposed armor within its stops. A flank shot can land on the outside of a thigh. A shorter attacker can reach a higher plate from an elevated bearing. This chooses a visible point of contact. It grants no headshot damage bonus.

[Bomb release](../../src/shared/sim/artillery.ts) starts at the individual rack, including bank. The bomber predicts travel before releasing. A store inherits both horizontal velocity components and ejects downward at 3.5 m/s under 9.81 m/s² gravity. Guidance removes at most 80% of the predicted miss and is also capped at 12% of the free throw, 4.25 metres and a time-dependent acceleration limit. Dispersion remains. A dispenser keeps its load together through the first 31% of flight. A hit on a roof or shield puts the blast there. A bomb that actually reaches dirt can excavate the ground.

A [clearance check](../../src/shared/sim/overflight.ts) accounts for the lowest point of an armed aircraft and the sweep of raised weapons. Deployment uses the same opening heights. A placement ghost cannot move the squad. On a tilted board a click first tests the nearest visible metal and then the squad footprint.

### Visual references

These are observation notes. All game shots use the game's own rigs, materials and effects.

- [MPC, 1917](https://www.mpcvfx.com/en/filmography/1917/) shows how broken reflections pick up a bright moving source while the nearby figure stays dark.
- [DNEG, Dune Part Two](https://www.dneg.com/our-work/dune-part-two) shows low material crossing the feet before the body disappears into dust. Look at the distance between successive layers of silhouettes.
- [ILM, Pacific Rim](https://www.ilm.com/vfx/pacific-rim/) uses small work lights and changes in specular response across wet steel to show scale in rain.
- [Sébastien Lagarde, Water Drop 3a](https://seblagarde.wordpress.com/2013/03/19/water-drop-3a-physically-based-wet-surfaces/) discusses diffuse darkening, roughness and view-dependent reflections on porous surfaces.
- Photographs of [tracked armor](https://en.wikipedia.org/wiki/M1_Abrams), [wet roads](https://en.wikipedia.org/wiki/Rasputitsa) and [winter operations](https://en.wikipedia.org/wiki/Winter_warfare) informed the relative height of travel staining, the soil displaced behind a vehicle and the visibility of tracks across snow.

## Repeat the field study

Use Node 24 and Chromium with WebGL 2. Run the capture scripts from the repository root after installing dependencies. Set `CHROMIUM` to your browser executable when using a system installation.

```sh
export CHROMIUM=/usr/bin/chromium
for map in steppe plains basin bastion
do
  OUT="/tmp/field/$map" WIDTH=1152 QUALITY=0 SURVEY=lenses SEED=5 TICK=290 PREROLL=16 \
    node scripts/3d/battle.cjs "$map"
done
```

Each directory contains 17 views and a `stats.json` recording camera positions. The four runs start from the same 546-unit deployment. Simulated time advances between lenses. The first three views show the deployment board. Particle variation and machine timing can change individual pixels.

| Map | Left | Center | Right |
| --- | --- | --- | --- |
| Frost Steppe | rim | advance | keys |
| Verdant Plains | rim | fit | sun |
| Dust Basin | advance | edge | deck |
| Sea Bastion | horizon | deck | sun |
