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

## First contact

[![A Titan takes the first hit, folds at the knees and burns on Sea Bastion](../screenshots/titan-collapse.gif)](../screenshots/breakwater.mp4)

[Watch both shots](../screenshots/breakwater.mp4) at 1536 × 864. One simulation tick lasts 50 ms. The recording samples each tick three times and plays at battle speed. It was rendered offline in Chromium.

| Start | Source | What to watch |
| --- | --- | --- |
| 0.00 s | Frost Steppe, seed 5, 546 deployed | A low pan looks along the line of advance. Follow the falling aircraft, its smoke trail and the flash at ground level. |
| 3.00 s | Sea Bastion, seed 13, 12 deployed | Five Lances fire on a Titan. Watch the stagger between the breach, the knee strike and the later ammunition fire. |

Count from zero in the final take. At frame 24 the Titan's health reaches zero. Its hip drops under gravity until the knees load up at frame 122. The delayed blast starts at frame 135. The impact and the landing each move the lens. The trace in `buckling/stats.json` records both the wreck age and the camera offset. Different legs, slopes and resting gun angles produce different contact times.

To record the source shots, set `CHROMIUM` to a WebGL 2 browser and run these commands from the repository root. `DPR` controls output resolution independently of the field of view.

```sh
export SUBFRAMES=3
OUT=summit WIDTH=1024 DPR=1.5 QUALITY=1 VIEWS=valley TICK=261 PREROLL=24 FRAMES=60 node scripts/3d/battle.cjs steppe
OUT=buckling WIDTH=1152 DPR=1.33333333333 QUALITY=0 FRAMES=72 node scripts/3d/battle.cjs --status collapse
ffmpeg -framerate 60 -i summit/%04d.jpg -framerate 60 -i buckling/%04d.jpg \
  -filter_complex '[0:v]trim=end_frame=180,format=yuv420p,setsar=1[a];[1:v]trim=end_frame=216,format=yuv420p,setsar=1[b];[a][b]concat=n=2:v=1:a=0[out]' \
  -map '[out]' -an -c:v libx264 -crf 22 -preset veryfast -pix_fmt yuv420p -movflags +faststart breakwater.mp4
unset SUBFRAMES
```

## Action Cam

[![Matched camera angles followed by artillery and close combat on Sea Bastion](../screenshots/action-cam-angles.jpg)](../screenshots/action-cam-angles.jpg)

Compare the first two rows vertically. They show the previous and current views at the same moments on Sea Bastion. On the left, the far formation comes into view behind the scouts. The center shows the defenders after a bombing run. On the right, the helicopter separates from the wrecks while its attackers stay in frame.

The third row follows a shell past a walking Titan. The camera used to travel through its leg at frame 244. The fourth row shows an incoming bomber, the blast among the escorts and the ground fight. Action Cam now chooses its own elevation. Taking manual control restores the player's tilt setting.

In a projection check of 16 matchups, two seeds and three views each, mean downward pitch fell from 22.7° to 12.8°. Both the lead and its first locked target projected inside the frame on 86.7% of 30,118 eligible ticks, up from 85.6%. That check excludes dedicated projectile shots and uses estimated unit centers. Smoke and foreground armor can still hide either actor. Inspect the rendered frames as well.

Reproduce the formation, shell and ground fight with the first command below. The second checks a narrow phone viewport. In `stats.json`, `take.pitchDeg` measures the rendered camera angle after terrain and wall clearance.

```sh
WIDTH=896 QUALITY=1 SEED=5 VIEWS=director TICK=1 PREROLL=1 FRAMES=552 SUBFRAMES=2 SAMPLES=78,202,244,395,635,729,1092 OUT=/tmp/formation node scripts/3d/battle.cjs bastion
WIDTH=414 HEIGHT=736 QUALITY=1 SEED=5 VIEWS=director TICK=122 PREROLL=122 FRAMES=370 SUBFRAMES=2 SAMPLES=45,100,153,525,596,665 ARMIES='buzzsaw*3,specter*2,bulwark/hunter*2,torchbug*3,riot*2' OUT=/tmp/portrait node scripts/3d/battle.cjs bastion
```

### Earlier attack sequence

[![Artillery, a bombing run, and an attack on the escorts of a heavy vehicle](../screenshots/action-cam-sequence.jpg)](../screenshots/action-cam-sequence.jpg)

Read each row from left to right. The first follows the actual round past a second battery. The next follows a Nightfall as its bombs fall between aircraft. The last shows a Thunderbird in the 546-unit battle, its first releases and the response of the shielded column. These samples span camera iterations. The side of approach can change as the director weighs nearby obstacles.

```sh
export WIDTH=896 QUALITY=1 SEED=5 VIEWS=director SUBFRAMES=3
ARMIES='thunderhead*3,firestorm*3,skyguard*2/hunter*4,torchbug*3,skyguard*2' TICK=60 PREROLL=60 FRAMES=128 OUT=/tmp/gun node scripts/3d/battle.cjs bastion
ARMIES='nightfall*3,thunderbird/bulwark*3,skyguard*2,juggernaut' TICK=61 PREROLL=61 FRAMES=142 OUT=/tmp/wing node scripts/3d/battle.cjs bastion
TICK=55 PREROLL=55 FRAMES=380 OUT=/tmp/column node scripts/3d/battle.cjs bastion
unset WIDTH QUALITY SEED VIEWS SUBFRAMES
```

The camera can anticipate a pass from closing speed, payload and bay height. The first visible release supplies the actual projectile ID. A burst from point defence ends the move at the interception. In `stats.json`, `take.attack.ndc` gives the rendered round’s normalized screen coordinates. The center is at zero and the edges are at ±1 on each axis.

## Simulation and display time

The [battle clock](../../src/client/battleClock.ts) schedules 20 fixed updates per battle second. Drawing interpolates between states. In a Chromium timing check, 120 ticks of the 546-unit replay produced 3,633 shots, 2,655 impacts and 386 survivors with no draws and with a 5 Hz consumer. A 747 ms stall caught up to the same outcome.

Both clocks share the browser main thread. A long stall can still delay updates. The timer repays missed ticks in bounded batches, while the renderer drops stale flashes. Hidden local battles suspend. Network Tug follows the server’s confirmed orders. The timing check measures simulation consistency and says nothing about native GPU throughput.

```sh
node --test test/{battle-clock,battleQueue,terminal-fire,director-attacks,incoming-run}.test.ts
```

## Firing on the move

[Watch the five shots](../screenshots/moving-fire.mp4) or [inspect the frames](../screenshots/moving-fire.jpg). Each sequence runs at battle speed. Chromium drew two frames per 20 Hz simulation step on Sea Bastion. The resulting 40 fps video is an offline recording. Measure live frame times separately.

| Starts at | What to watch |
| --- | --- |
| 0.0 s | The Jackal accelerates across the target, fires three times in motion and brakes. Watch the front wheels and the cannon separately. |
| 3.4 s | The Viper fires to the left, brakes and banks across to the second contact. Roll varies from about −9° to +10°. |
| 7.5 s | The Riot Rotary turns beneath its twin guns. The barrels track the intercept while individual rounds spread. |
| 11.4 s | Two groups of 24 Gnashers close, plant their tools and break away to the next contact. |
| 15.1 s | Action Cam picks up one Thunderhead round at the muzzle, follows the flight and holds the impact. The tracked projectile stayed in frame on all 122 flight samples. |

Tracks take longer to get up to speed and brake than a light melee chassis. Collision shoves count toward actual displacement but never power the next stride or bank. Gunships can slide sideways while keeping the nose on a target. Jets roll into the turn and pitch with a climb or dive. A bank shifts the weapon mounts as well as the visible airframe.

The driver and each gun can keep separate targets. A small advantage has to persist across scans to take a gun off a viable contact. During reload the gun can anticipate a target leaving range. Explicit orders, kills, lost contacts and deliberate sweeps have their own rules. A free turret compensates for hull yaw up to its traverse stops. A weapon still needs a clear firing lane. These changes can shift engagement times and match outcomes even with the same damage and reload values.

### Three scouts, three shells

[Compare both runs at battle speed](../screenshots/advance-line.mp4). A level-two Jackal has three shells. Each can destroy one full-health Buzzsaw. The three scouts hold positions 12 cells apart. A Bulwark guards the far end of the road.

[![At the same instant, the earlier Jackal is stopped with two rounds left while the updated Jackal passes the second wreck at full speed.](../screenshots/advance-line.jpg)](../screenshots/advance-line.mp4)

The earlier driver stopped at the second scout with two shells still loaded. It spent 3.15 seconds there while the gun topped up and fired. The new driver uses those shells on the move and takes the full five seconds to reload after the third shot. It holds about 53% speed during that approach, opens fire as soon as the gun is ready, then stops to fight the Bulwark.

| Battle time | [Earlier](https://github.com/cktang88/autobattler-2/commit/4e273204) | [Updated](https://github.com/cktang88/autobattler-2/commit/5b16bb45) |
| --- | ---: | ---: |
| First scout destroyed | 2.05 s | 2.05 s |
| Second scout destroyed | 8.35 s | 5.15 s |
| Third scout destroyed | 14.65 s | 8.20 s |
| First shot at the Bulwark | 20.75 s | 13.00 s |

The table uses simulation ticks from battle start. The film covers ticks 19–280. For each view, the speed bar measures the driver's own velocity as a fraction of top speed. A lit block represents a remaining shell, including rounds unavailable during a partial reload.

An advancing ground unit checks for a visible follow-up ahead, braking room and a credible finishing hit after armour and shields. It rechecks during flight. A pair of guided rockets can count together once both are tracking. Losing one lock, a second enemy closing in or a hold order can change the decision. A shell fired head-on keeps its original bearing and spread, with room for a braking target before its range fuse goes off.

Repeat the updated run on Sea Bastion with Playwright Chromium. The recorder saves the driver's speed and magazine state in `stats.json` alongside the frames. The comparison uses the same recorder on the earlier simulation. Both views are offline captures at two frames per 20 Hz step.

```sh
node --test test/advance-fire.test.ts
SEED=13 WIDTH=960 HEIGHT=360 FRAMES=262 SUBFRAMES=2 QUALITY=1 \
  OUT=/tmp/advance-line node scripts/3d/battle.cjs --status advance-line
```

### Motion checks

[The motion check](../../scripts/motion-check.ts) runs seven lineups at seeds 5 and 77, including two 546-unit battles. It measures live units or armed mounts for up to 110 battle seconds. Each value below is a count per 10,000 active ticks.

| Event | [Original](https://github.com/cktang88/autobattler-2/commit/0a844e42) | [Moving fire](https://github.com/cktang88/autobattler-2/commit/4e273204) | [Rolling advance](https://github.com/cktang88/autobattler-2/commit/d1ab5055) |
| --- | ---: | ---: | ---: |
| Hull reverses turn | 198.07 | 10.33 | 10.53 |
| Gun reverses traverse | 64.30 | 11.22 | 11.09 |
| Driver returns to the previous target | 9.61 | 2.28 | 1.35 |
| Gun returns to the previous target | 8.95 | 3.35 | 3.31 |

In the two 546-unit runs, quick returns to the previous driving target fell from 79 to 37 and from 103 to 43. Vehicles with a dual-purpose main gun now hold course when a flyer and a ground contact trade a small distance lead. Across all 14 runs, quick returns fell from 330 to 193. Hull turn reversals rose slightly, particularly in the seed 5 stress battle and the seed 77 swarm.

A reversal requires **two consecutive turns over 2° in opposite directions**. A return means A → B → A within one second while both contacts survive. The gun check includes pre-aim. A real dodge can count as a reversal. Watch the recording as well.

The camera checks also cover a fight along the north wall. Run `buzzsaw*3,riot*3` against `bulwark*2,skyguard*3` and again against `skyguard*2` on Sea Bastion. At seeds 5 and 77, side 0 kept the last casualty in frame for the final 3.2 seconds of all eight runs at 768×432 and 390×694. Neither trading fire nor transferring to the adjacent surviving defender caused a cut in that interval. Check by casualty rather than a fixed tick when movement changes.

```sh
node scripts/motion-check.ts
node --test test/{moving-fire,target-handoff,flight-attitude,direct-tracking,director-motion,director-composition}.test.ts

export WIDTH=768 QUALITY=1 SUBFRAMES=2
FRAMES=68 OUT=/tmp/jackal node scripts/3d/battle.cjs --status wheels-pass
FRAMES=82 OUT=/tmp/viper node scripts/3d/battle.cjs --status gunship-shift
FRAMES=78 OUT=/tmp/rotary node scripts/3d/battle.cjs --status tracks-pass
SEED=5 TICK=69 PREROLL=69 VIEWS=director FRAMES=74 OUT=/tmp/swarm \
  ARMIES='ripper*3/ripper*3' node scripts/3d/battle.cjs bastion
SEED=5 TICK=72 PREROLL=72 VIEWS=director FRAMES=117 OUT=/tmp/battery \
  ARMIES='thunderhead*3,firestorm*3,skyguard*2/hunter*4,torchbug*3,skyguard*2' \
  node scripts/3d/battle.cjs bastion
```

## Tracking through a formation

Start with **Slow Beam** against seven Scouts. Watch the barrel as it leaves the first contact. In the 60 Hz capture the first strike is at frame 3. At frames 6–14 the light travels between the hulls. At frame 15 the next Scout takes the hit. The first four pulses reach four different Scouts over 0.6 seconds. Seeking during the move restores the moving light without replaying a hit.

| Weapon | When the muzzle moves | What can deal damage |
| --- | --- | --- |
| Suppressor MG, Slow Beam | Once a light vehicle is pinned, look for an unpinned neighbour in the same squad. | A bullet needs a physical hit. A short illuminated beam traverse spends no extra damage pulse. |
| Flamethrower, Napalm Projector | After ignition, sweep onto nearby untreated armour. | Fuel already travelling can still light a different hull. |
| Rotary and belt-fed guns | Start laying the next shot as rounds in flight are expected to finish the first target. Keep the drive spinning across short, clear transfers. | A crossing round leaves along the actual barrel bearing. It can miss and never reserves a kill on the intended target. |
| Annihilator, Focus Laser | Stay on the same receiver while the path is clear. Keep the ramp through the intervals between damage samples. | Power starts over on a new receiver. A predicted kill cannot take the lock away. |

Reproduce the close and overhead passes with the same seed. `stats.json` records each step’s target, actual discharge, live lock and number of suppressed or burning receivers. Repeated frames of a single simulation tick share its event list.

```sh
for gun in suppress burn-line rotary-line focus-line ramp-line
do
  for view in 0 1
  do
    OUT="/tmp/stream/$gun-$view" TOP="$view" WIDTH=960 QUALITY=1 FRAMES=64 SUBFRAMES=3 \
      node scripts/3d/battle.cjs --status "$gun"
  done
done
node --test test/{sustained-traverse,heavy-tracks,live-optics,beam-channels}.test.ts
```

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

## A sightline through the legs

[![A low-mounted Weaver Annihilator reaches the underside of a Citadel climbing out of Dust Basin](../screenshots/grade-duel.jpg)](../screenshots/grade-duel.jpg)

[![The same tick from above shows the beam clearing the legs and the two Citadel guns flanking the Weaver](../screenshots/grade-duel-top.jpg)](../screenshots/grade-duel-top.jpg)

The Weaver starts **45 m** from the Citadel and nearly **2.8 m** lower. The belly gun cannot elevate to the usual chest sight. It traverses to a clear section of the Citadel’s lower hull. The return guns look close to the Weaver's shoulder from the side. The nearest muzzle center was 1.20 m clear at the closest sampled moment. The overhead view shows why.

Across 12 frames sampled over 0.85 s, the Annihilator reached the first plate at 53.1–53.6% of the Citadel's height. The largest difference between the drawn beam direction and the bore was under 0.001°. The [camera drill](../../scripts/3d/beam-scene.js) measures each barrel centerline and muzzle against the other rig. It does not test the whole swept volume of a receiver.

```sh
for lens in exchange overhead
do
  OUT="/tmp/slope/$lens" WIDTH=848 QUALITY=0 CLEAN=1 MAP=basin \
    ORIGIN=24,61 SEPARATION=9 HULL=arachne TARGET=citadel:doomsday,massdriver \
    TAKE="$lens" LOW=.54 YAW=1.49 SAMPLES=0,2,5,8,11,15,18,22,28,34,42,51 \
    node scripts/3d/beam-drill.cjs annihilator
done

node scripts/3d/peer-aim.ts > /tmp/approach.json
node scripts/3d/peer-aim.ts --contact > /tmp/close.json
```

The static survey pairs 33 grounded fits against their own silhouettes and adds 155 ordered pairings of different hulls within the height band. Each weapon gets 32 bearings. The band runs from 82% to 125% of the target’s height. The second run shifts the firing pin to near-contact distance on the level and at ±7% grade. A contact below 46% of a walker or 26% of a vehicle is flagged for inspection.

| Sight survey | Poses | Missing | Low | Screened by nearer armor |
| --- | ---: | ---: | ---: | ---: |
| Approach and ordinary range | 15,808 | 0 | 0 | 0 |
| Near contact | 23,712 | 0 | 0 | 0 |

These are resting geometry checks. In motion, a limb or a passing gun can cover the original sight. A short attacker, a projectile at the end of its range or a shot constrained to a lower lane can still legitimately hit a shin. A continuous beam stays on its original plate while the shot remains clear. A detached shell keeps its flight direction. If a replay starts after launch, the renderer reconstructs the contact from the recorded firing position and the receiver's available pose.
