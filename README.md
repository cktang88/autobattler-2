# Ironclad Assembly

Build a fighting force from purpose-built vehicles, weapons and equipment in this browser autobattler inspired by **Mechabellum** and *Echoes of the Architect*. Test a design against the AI or play asynchronously with another player. Each of you deploys on your own schedule, and the server runs the battle when both sides are ready.

![Thunderhead artillery walker traversing and firing](docs/screenshots/jack.gif)

*Studio animation of the Thunderhead's in-game rig showing traverse, elevation and recoil.*

[Original concept](docs/screenshots/jack-concept.png) · [Battlefield close-up](docs/screenshots/jack-field.jpg) · [Directly overhead](docs/screenshots/jack-top.jpg)

## First contact

[![A burning aircraft falls over the front line on Frost Steppe](docs/screenshots/breakwater.jpg)](docs/screenshots/breakwater.mp4)

[Watch the battle film](docs/screenshots/breakwater.mp4) · [Inspect the Titan collapse](docs/research/field-survey.md#first-contact) · [Compare the four battlefields](docs/research/field-survey.md#light-weather-and-ground)

Follow a falling aircraft over a 546-unit battle on Frost Steppe. On Sea Bastion, watch five Lances bring down a Titan in a 12-unit firing drill. Both shots were recorded offline in the game renderer at 60 samples per battle second.

[**Fire on the move**](docs/screenshots/moving-fire.mp4) · [Frames and replay commands](docs/research/field-survey.md#firing-on-the-move)

Watch the Jackal fire across a turn, the Viper bank between targets and the Riot Rotary brake under sustained fire. Two swarms collide before Action Cam follows a Thunderhead shell all the way to impact.

[**Three scouts, three shells**](docs/screenshots/advance-line.mp4) · [Replay the same approach](docs/research/field-survey.md#three-scouts-three-shells)

Watch the same Jackal before and after the driver update. It shoots through three scouts, slows to reload and takes up a firing position against a Bulwark. The two views share a clock and camera path.

## Titan versus Warlord

[![A Titan tracks a walking Warlord with its Annihilator Beam. The beam broadens and the target buckles from the chest down.](docs/screenshots/annihilator-lock.gif)](docs/screenshots/annihilator-lock.mp4)

[Watch at 60 fps](docs/screenshots/annihilator-lock.mp4) · [Recreate this shot](docs/research/weapon-response.md#repeat-a-comparison)

Watch the white core grow as the Titan holds its W5 Annihilator on one chest plate. In this exchange it stays there for 2.15 seconds, widening by 67% before the Warlord falls. The first blast breaks out at the burn mark. Secondary explosions follow the collapsing hull.

## Matriarch

[![Matriarch walking and firing its 240 mm siege cannon in battle](docs/screenshots/matriarch.gif)](docs/screenshots/matriarch.mp4)

[Real-time clip](docs/screenshots/matriarch.mp4) · [Title screen](docs/screenshots/command-menu.jpg) · [Unit Designer](docs/screenshots/matriarch-workbench.jpg) · [All 45 frame roles and same-gun comparisons](docs/hull-roles.md)

Select **Matriarch** on the title screen to inspect the command walker, or **Watch battle** to see it in a live skirmish. Its independently traversing cannon recoils between two fixed armored cheeks. Keep allies within 30 m for a 15% fire rate bonus.

The loop shows one second of battle at half speed. The [60 fps recording](docs/screenshots/matriarch.mp4) captures three frames per simulation tick, including the shell clearing the muzzle brake. The title painting is concept art. The clip uses the playable model, battle renderer and cinematic camera on Sea Bastion. In a match, use the camera button during combat to follow the action. The camera pans across the line of fire and zooms in on individual exchanges. It holds each shot for at least three seconds of playback, even at 4× speed. Pan or zoom to take control again.

## Six ways to stop a swarm

[![Riot Dynamo discharging both Tesla coils into a line of advancing scouts](docs/screenshots/riot-dynamo.gif)](docs/screenshots/riot-reel.mp4)

[Watch all six opening volleys (30 seconds)](docs/screenshots/riot-reel.mp4) · [Compare equal-supply results and counters](docs/riot.md)

Open **Loadout** and search **Riot Frame** to see the six ground batteries and the Skywall anti-air variant. **Riot Guard** starts in your deck. Against a column, swap in **Darts** to fire through several hulls. Against shields, **Dynamo** chains lightning across the formation.

Each clip shows one purchase facing 16 Buzzsaw scouts. Watch the muzzle up close, then see the same volley from above. The game sampled 60 frames per battle second, played here at 24 fps. The comparison table uses equal supply.

## Foundry vehicles

[Watch all 12 Giants and Titans firing](docs/concepts/capital/giants.mp4) · [Compare Monolith before and after the leg rebuild](docs/concepts/capital/monolith.mp4) · [Inspect the ankle close-up](docs/concepts/capital/README.md)

[Visual standard and review checklist](docs/3d-units-guide.md#thunderhead-standard) · [Frame and weapon compatibility](src/shared/frames.ts)

In the designer, select the **Thunderhead** starter. Its howitzer sits between two armored shoulders above four articulated legs. The upper assembly turns independently of the feet. The orange stripe marks the red team and changes to blue on the opposing side. The Backstop Crawler pairs the same walking mechanism with a rail accelerator and two banks of charge cassettes.

Foundry is the default 3D vehicle set. Use `?foundry=1` or `?foundry=0` to compare vehicle sets without changing your saved preference.

### Torchbug versus a Titan

[![The same Torchbug hit before and after the change. On the right, the fire follows one knee as the Titan walks.](docs/screenshots/torchbug-titan.jpg)](docs/screenshots/torchbug-titan.mp4)

[Watch the nine-second firing drill](docs/screenshots/torchbug-titan.mp4) · [Compare the same frame at full size](docs/screenshots/torchbug-titan.jpg)

On the left, one light flamer used to engulf the entire Titan. On the right, watch the flame follow the struck knee. The orange patch on the pavement is spilled fuel. It can ignite another vehicle for 1.5 seconds after the last splash. The armor keeps burning for six seconds after the last direct hit.

The clip uses the battle renderer on Sea Bastion. The Titan is unarmed and the Torchbug stops firing after a single burst. The last ground hazard expires at 3.8 seconds. The knee stops taking burn damage at 8.4 seconds.

### Crossfire

[![Four flame jets, two machine guns and two beams striking a Titan from different sides. The right panel shows the individual contacts.](docs/screenshots/crossfire.jpg)](docs/screenshots/crossfire.mp4)

[Watch the side-by-side replay](docs/screenshots/crossfire.mp4) · [Inspect the legs at full size](docs/screenshots/crossfire.jpg)

Four Torchbugs surround an unarmed Titan, then repeat the attack on a Matriarch. Watch the separate fires stay on the moving joints while the two beams track their own plates. The strongest active burn sets the damage. Both panels use the same camera and simulation ticks.

### Where the shot lands

[![A Giant's track takes a stun bolt and a Titan's shield deflects a round. The updated effects are on the right.](docs/screenshots/status-contacts.jpg)](docs/screenshots/status-contacts.mp4)

[Watch six hits side by side](docs/screenshots/status-contacts.mp4) · [Inspect all 12 heavy chassis](docs/screenshots/heavy-status.jpg) · [Run the same encounters](docs/wip/README.md#status-effects-on-giants-and-titans)

Watch the charge stay on the Giant’s track. On the Titan, the weapon receiver sparks when disarmed, a shield hit sends a ripple across one patch of the field, and a critical engine vents from the back. The icons above the vehicle stay visible even when its shoulders hide a damaged leg.

### Five tracked vehicles and their gun mounts

The top row shows the previous mounts. The bottom row shows the current Crab, Juggernaut, Colossus, Siege Platform and Goliath from left to right.

[![Five tracked frames before and after the gun mount redesign, seen from above](docs/screenshots/tracked-mounts.jpg)](docs/screenshots/tracked-mounts.jpg)

### Close views from the original hulls to the current builds

[![Before, revised, and overhead views of Crab, Juggernaut, Colossus, Siege Platform and Goliath](docs/screenshots/low-profile.jpg)](docs/screenshots/low-profile.jpg)

The first two **revised** vehicles carry the same Napalm Projector. The Bunker Crawler (Crab, **2 × 3**) carries it off-center alongside a filter pack. The mount rises as the gun swings over the rear fan. A claw or drill instead uses a centerline wrist. The Monolith Hull (Juggernaut, **3 × 3**) wraps a swept shield around the projector and leaves the throat open between its track guards.

The Monarch (Colossus) carries its long gun on a twin-ram recoil sled. The Siege Platform exposes the toothed sector that moves with the barrel. The cameras frame each vehicle individually. The original Crab carries a claw and the revised Warhulk adds a second gun.

[Compare three Warhulk (Goliath) loadouts up close and overhead](docs/screenshots/warhulk.jpg). From top to bottom, the rotary cannon has a curved ammunition feed, the flak battery carries a radar, and the Inferno Projector and Tesla Coil sit on opposite sides of the bow. That last configuration uses the center deck for cooling and pressure storage.

[Watch the firing sequences from the front and rear](docs/screenshots/fire-review/)

### Five gun sizes at the same zoom

[![From a Raider’s 20 mm autocannon to the Citadel’s Doomsday Howitzer, each row shows a muzzle flash, a round in flight and a hit on a Titan.](docs/screenshots/weapon-scale.jpg)](docs/screenshots/weapon-scale.jpg)

Read across each row from the trigger to the hit. The middle frame is 67 ms after firing. The right frame is 117 ms after impact. The two Wardens in the middle carry different guns on the same hull. Look for the heavier round and longer plume on the 120 mm.

[How gun size and damage shape the shot](docs/research/weapon-response.md) · [Inspect at full resolution](docs/screenshots/weapon-scale.jpg)

### Weapon mounts in combat

[![Six gameplay frames showing weapons firing from ground vehicles, rotorcraft and jets](docs/screenshots/firing-stations.jpg)](docs/3d-units-guide.md#7-firing-effects-match-the-guns)

[![Strike Jet ejecting paired missiles before their motors light in slow motion](docs/screenshots/strike-jet-release.gif)](docs/screenshots/fire-review/)

[Inspect the original 41 close-range firing sequences](docs/screenshots/fire-review/)

The Warden and Warhulk fire from traversing gun mounts. The Heavy Helicopter’s flak batteries sit above the rotor disks, and the Strike Jet ejects missiles from paired nacelle pods before their motors ignite. The Strategic Bomber fires down from a belly turret while the Lance carries its accelerator between two forward trunnions.

## Inside the hangar

![Thunderhead on the service table with mechanics, a tow tractor and a rolling crane](docs/screenshots/designer.jpg)

[5 m scout](docs/screenshots/hangar-scout.jpg) · [Hornet on the hydraulic lift](docs/screenshots/hangar-hornet.jpg) · [50 × 45 m Kronos footprint](docs/screenshots/hangar-kronos.jpg) · [Annihilator at peak charge](docs/screenshots/annihilator-charge.jpg)

The three technicians are 1.8 m tall in every bay. Compare them with Buzzsaw’s wheels, the Hornet’s lift and the toes of the Kronos walker. Each grid cell represents five metres.

Select an [installed weapon](docs/screenshots/kronos-mounts.jpg) to compare compatible replacements, even with every socket full. Double-click a part to fit it or tap it in the mobile picker. **Cycle** runs the selected mechanism. Drag to turn or tilt and scroll to inspect it up close. The roof clears for an [overhead view](docs/screenshots/hangar-overhead.jpg). **Ranges** hides the bay and plots each weapon’s reach.

## At track height

[![Twelve views of one deployment in snow, grassland, desert dust and rain. The first two rows show the same strike against different terrain.](docs/screenshots/field-weather.jpg)](docs/screenshots/field-weather.jpg)

The rows show **Frost Steppe**, **Verdant Plains**, **Dust Basin** and **Sea Bastion**. Follow the ejected snow and soil behind moving tracks. On the wet deck, look for light from the gun reflecting between passing feet.

[Field study and camera settings](docs/research/field-survey.md) · [Earlier surface comparisons](docs/concepts/ground/README.md) · [546 units on Sea Bastion at tactical zoom, close up and on Action Cam](docs/screenshots/action-cam-546.jpg)

[![Three Action Cam sequences showing artillery, a bomber formation and a heavy strike on the front line](docs/screenshots/action-cam-sequence.jpg)](docs/research/field-survey.md#action-cam)

**Action Cam** follows a shell from the gun to the front line. On a bombing run it picks up the aircraft before release, descends with the bombs and stays for the response. In the closing exchange it tries to keep the last defender and the attacker in frame together.

In matches and **Playground**, select the camera beside the zoom buttons to follow the fighting. In **Tug of War**, choose **Action Cam** in the upper left. Pan or zoom to take control again.

## Firing from a moving platform

[![A thermal cutter firing between two heavy hulls](docs/concepts/fire-control/line.jpg)](docs/concepts/fire-control/README.md)

[Watch the sniper fire in slow motion](docs/concepts/fire-control/sniper.gif) · [Compare prism fire and heavy vehicle close-ups](docs/concepts/fire-control/README.md)

## Earlier weapons in motion

[![Two formations trading fire at Sea Bastion](docs/concepts/salvo.jpg)](docs/concepts/salvo.mp4)

[Watch the engagement at three zoom levels](docs/concepts/salvo.mp4) · [Compare firing cycles](docs/concepts/firing-cycle.jpg) · [Compare damage at 350 ms, 1 s and 40 s](docs/concepts/wreck-cooling.jpg) · [Motion checklist and performance measurements](docs/concepts/combat-motion.md)

The engagement starts with 438 units and uses custom loadouts to put split beams, thermal cutters and railguns in the same battle. The clip shows 66 consecutive simulation ticks at 20 ticks per second. It was rendered offline.

## Sea Bastion battle and model review

[Compare all 19 light chassis](docs/concepts/small-review.md) · [Walkers](docs/concepts/small-walk.jpg) · [Ground vehicles](docs/concepts/small-drive.jpg) · [Aircraft](docs/concepts/small-air.jpg)

[![Sea Bastion at three zoom levels before and after the renderer changes](docs/concepts/small-battle.jpg)](docs/concepts/small-review.md#battle-test)

[566-unit battle timings](docs/concepts/small-review.md#battle-test) · [Wall-clock recording](docs/concepts/small-live.mp4) · [Earlier formation tests](docs/concepts/formation-review.md) · [Consecutive simulation steps](docs/concepts/step-drill.mp4)

The wall-clock recording includes the stalls on the software renderer. The simulation clip plays one frame per tick to show recoil, projectile movement and impacts.

[![Bastion and Peregrine in close and overhead battlefield views](docs/concepts/fork-playable.jpg)](docs/concepts/fork-playable.jpg)

[Compare the design study](docs/concepts/fork-study.png) · [Line and siege armor](docs/concepts/detail-line.jpg) · [Capital vehicles and walkers](docs/concepts/detail-capital.jpg)

## Weapon gallery

[Browse the earlier 83-weapon study in close and overhead views](docs/concepts/arsenal/README.md) · [Guided stores and railguns](docs/concepts/arsenal/02.jpg) · [Artillery and optics](docs/concepts/arsenal/03.jpg) · [Flak and melee](docs/concepts/arsenal/05.jpg)

The weapon sheets show each assembly under studio lighting. The [41 chassis comparisons](docs/concepts/README.md) show how the weapons fit the vehicles in battle. Look for the raised stern turrets on Citadel and the alternating gun positions on Landtrain.

## Chassis in motion

[Watch the 41-chassis drill (MP4)](docs/concepts/motion.mp4) · [Jump to a chassis by timestamp](docs/concepts/motion.md)

This earlier animation drill predates the latest model pass. Each pair shows the same simulation step from close range and overhead. The footage samples movement, turning and the first attack with one loadout per chassis. The camera follows a staged engagement, and the intervals between samples vary.

[![Raider, Hunter, Strider and Needle in the 3D battlefield, close and overhead](docs/concepts/light-mechs-playable.jpg)](docs/concepts/light-mechs-playable.jpg)

From top to bottom, Raider carries paired laser forearms, Hunter has an offset rangefinder beside its rifle, Strider carries two eight-cell launchers and Needle drives its cutters forward on telescoping arms. [Compare the light mech concept sheet](docs/concepts/light-mechs.png).

## Chassis gallery

[Compare five vehicles before and after the armor pass](docs/concepts/armor-comparison.jpg). Look at the joints between Raider’s shoulder plates, the layered bow on Warden and the separate wear plates across Riot’s plough.

[All 41 revised studies and their in-game counterparts](docs/concepts/iterations.md) · [Bastion, Warlord and Warhulk](docs/concepts/heavy-playable.jpg) · [Strider, Hunter and Warden](docs/concepts/line-playable.jpg)

[Browse the 35 new comparisons by role](docs/concepts/iterations.md#fleet-comparisons) · [New walker study](docs/concepts/walkers-study.png) · [Playable walkers](docs/concepts/walkers-playable.jpg)

[Mobile artillery in game](docs/concepts/mobile-artillery.jpg) · Gun Carriage, Longarm and Siege Platform, shown up close and from above.

[Compare all 41 chassis with their original concepts](docs/concepts/README.md). [See the first-round visual rankings](docs/concepts/ranking.md) for the differences reviewers found at close range and from directly above.

[Compare the five largest original mismatches before and after the rebuild](docs/concepts/rebuilds.jpg). From top to bottom, the rows show Landtrain, Citadel, Leviathan, Bunker Crawler and Siege Platform. Each pair uses the same loadout.

| Chassis group | Design | In battle |
|---|---|---|
| Patrol and support | [Concepts](docs/concepts/patrol.jpg) | [Close and overhead](docs/concepts/field-patrol.jpg) |
| Capital vehicles | [Concepts](docs/concepts/capital.jpg) | [Close and overhead](docs/concepts/field-capital.jpg) |
| Line armor | [Concepts](docs/concepts/armor1.jpg) | [Close and overhead](docs/concepts/field-armor1.jpg) |
| Siege armor | [Concepts](docs/concepts/armor2.jpg) | [Close and overhead](docs/concepts/field-armor2.jpg) |
| Bipeds | [Concepts](docs/concepts/legs1.jpg) | [Close and overhead](docs/concepts/field-legs1.jpg) |
| Heavy walkers and crawlers | [Concepts](docs/concepts/legs2.jpg) | [Close and overhead](docs/concepts/field-legs2.jpg) |
| Tactical aircraft | [Concepts](docs/concepts/air1.jpg) | [Close and overhead](docs/concepts/field-air1.jpg) |
| Bombers and heavy lift | [Concepts](docs/concepts/air2.jpg) | [Close and overhead](docs/concepts/field-air2.jpg) |

![Tactical view of a 546-unit battle on Sea Bastion](docs/screenshots/foundry-overview.jpg)

[Front lines](docs/screenshots/bastion-ranks.jpg) · [Ground view of the same battle](docs/screenshots/foundry-close.jpg) · [Earlier battle footage on Frost Steppe](docs/screenshots/foundry.gif)

The [Foundry builders](src/client/proto3d/foundry) cover 45 chassis and 83 weapon designs, including two retired melee weapons. Profiles share structural families, and most passive upgrades have no separate exterior model. Run `node --test test/foundry.test.ts test/ammo3d.test.ts` to check geometry, moving parts and weapon bindings.

## Screenshots

| Unit designer | Weapon ranges in the designer |
|---|---|
| ![Fit the Thunderhead in the maintenance hangar](docs/screenshots/designer.jpg) | ![Range view: every weapon's reach drawn from its own mount](docs/screenshots/designer-ranges.jpg) |
| **Deck builder (vs AI)** | **Deploying, with ranges shown** |
| ![Deck builder: drag designs into a 9-card deck and see what it covers](docs/screenshots/deck-builder.jpg) | ![3D deployment with weapon ranges on the field](docs/screenshots/3d-deploy.jpg) |

## Original 3D vehicles

The designer and battlefield use the same procedural Three.js models. Pick a chassis to set the weapon layout. Tracked vehicles can traverse their guns while the hull keeps moving, and walkers turn their upper bodies to aim. The gallery shows six builds at different scales.

![Bastion Hull, Monarch Frame, Riot Frame, Siege Platform, Warhulk Frame and Titan Walker](docs/screenshots/3d-gallery.jpg)

[How chassis, mounts and weapons are built](docs/3d-units-guide.md)

## 3D battlefield

Battles and the unit designer require WebGL 2. Enable hardware acceleration in your browser.
The camera tilt, shadow and texture settings are independent of the tactical HUD.

## Run

```bash
npm install
npm start          # builds the client and serves it + the API on http://localhost:8080
```

`PORT`, `DATA_DIR` (default `./data`) and `TRUST_PROXY` configure the server. `npm test` runs the test
suite, `npm run typecheck` checks types.

## Deploy (Fly.io)

`fly.toml` and the `Dockerfile` are ready. One-time setup, from the repo root:

```bash
fly launch --no-deploy --copy-config     # pick a free app name (edit `app` in fly.toml) and a region
fly volumes create ironclad_data --size 1 --region iad   # same region as primary_region in fly.toml
fly deploy
```

After that, `fly deploy` ships each update. Players and async PvP matches are JSON files on the
`ironclad_data` volume, so run exactly one machine (`fly scale count 1`); a second machine would get its own
volume and its own copy of the data. The machine sleeps when idle and wakes on the next request; the server
saves its data on shutdown, so nothing is lost. Health check: `GET /api/health`.

## How it plays

1. **Garage** — Pick one of [45 frames](docs/hull-roles.md). Each comes with its own running gear, weapon positions and equipment bays. Search by frame, drive or weapon to see the carriers for a particular gun.
   - **Weapons** — Each station accepts a short list of compatible weapons. The five grades are W1 Light, W2 Standard, W3 Heavy, W4 Siege and W5 Capital. Most twin mounts take a matching pair. A Warden can carry a 120 mm cannon, while a Thunderhead uses a dedicated four-legged howitzer carriage.
   - **Equipment** — Armor and utilities fit separate bays. Adding a sensor or changing a plate leaves the gun positions alone. Frame changes retain compatible equipment and fit a default weapon when the old armament cannot transfer.
   - **Range** — Ranged weapons start at 40 m before chassis and module modifiers. The three flame projectors reach
     40 m, 42.5 m and 45 m from light to heavy. Melee weapons and bomb bays keep their close-range limits.
   - **[Close assault](docs/close-assault.md)** — Scout, Needle, Outrider and Bunker Crawler gain speed and armor when every fitted weapon is a melee tool. A second matching tool adds another strike. Equipment bays stay available.
   - **Weight vs capacity** sets speed (up to +25% when light, crawling when overloaded, illegal past 150%).
   - Weapons differ in firing pattern (sustained, clip + reload, salvo, single shot) and accuracy:
     beams/rails never miss, missiles home, and every other projectile leads its target (aims where a target on
     its current course will be when the round arrives). Slow artillery shells and rockets can still be slipped
     by a target that changes course mid-flight; turrets only fire once aligned.
2. **Deck** — bring up to 9 designs into a match.
3. **Rounds** — Start with 600 supply. Income increases by 120 each round and unspent supply carries over.
   Buy blocks from your deck, place them on your half of the grid or upgrade existing units to level 3. Both sides
   commit before placements are revealed. Units redeploy every round.
4. **Battle** — fully automatic and deterministic. The loser takes damage based on the enemy's surviving
   units. Start at 100 HP and lose when you reach zero. Hold `Alt` during combat to show all health bars.

### Your first nine designs

Search **Loadout** by name, weapon or role. Select a design in your collection, then the card it replaces. **Use starter deck** restores this lineup and **Undo** brings back the previous one. Your saved designs stay in the garage.

| Design | Supply | What one purchase does |
| --- | ---: | --- |
| Buzzsaw | 110 | Eight fast scouts raid the flanks and reveal cloaked units within 25 m. |
| Breacher | 130 | An armored crawler charges with a hammer. Its demolition charge hits enemies within 10 m of the hull when it dies. |
| Riot Guard | 110 | Two tracked vehicles each fire a pair of scatterguns. Put them between an incoming swarm and your long guns. |
| Skywall | 80 | Two quad 20 mm mounts cover the formation against aircraft. They cannot engage ground units. |
| Specter | 200 | A cloaked 8×8 skirmisher fires a Gauss gun from 60 m and backs away from pursuers. |
| Thunderhead | 80 | A walking howitzer fires over the screen. Keep the enemy outside its minimum range. |
| Field Medic | 110 | Repairs a wounded ally within 30 m and shields the group within 15 m. |
| Nightfall | 130 | One jet bomber drops two loads of bombs on a pass. |
| Valkyrie | 150 | One heavy helicopter covers the advance with twin autocannons and boosts nearby allies’ fire rate by 12%. |

Buy Riot Guard twice, then add Skywall, Buzzsaw, Field Medic and Thunderhead for exactly **600 supply**. For an air opening, take Nightfall, Valkyrie, Skywall, Riot Guard and Breacher for the same price.

Search **Riot Frame** for five more ways to clear a swarm. **Dynamo** chains lightning through shields, **Quake** shoves enemies apart, **Barrage** lobs grenades, **Darts** shoots through columns and **Rotary** builds up sustained fire. [Compare all six ground loadouts and their counters](docs/riot.md).

### Tug of War

**Adaptive** follows the front line and helps frame your deployment zone. Switch to **Action Cam** in the upper left for sweeping shots of the fighting. Both work against the AI and in multiplayer. Selecting a squad leaves Action Cam and brings your deployment zone back into view.

The starting roster includes the Kestrel bomber and Viper gunship. Both are individual aircraft available at the first tier, alongside Riot Guard and Skywall.

A real-time mode (main menu → choose a game mode → **Tug of War**), against the AI (easy / normal / hard) or in Multiplayer (quick
match, or a private game with a join code). One endless battle on its own field: half the standard width and a
quarter longer (240 m x 575 m), with a shallower deploy zone per side. Each side has a castle at its back edge and
earns gold every second. Spend it on blocks from your **tug roster** (up to 9 designs, kept separately from the
Loadout deck) and drop them anywhere in your deploy zone while the fight runs. After a 5 s spawn time (frozen where
they landed, though their guns already fire) they march straight up their lane, fight anything
that comes within reach and shell the enemy castle once they get there. Each design has a 5 s buy cooldown (a wedge
sweeps round its card), so one cheap unit can't be spammed. Castles start with a plain heavy machine gun; the
**Castle gun** shop (`G`) sells any other gun, priced by what it does, titan guns included. Gold can also be **invested** in a higher
income rate or spent to **unlock the next hull tier** (Light and Medium to start, then Heavy, Giant, Titan). Destroy
the enemy castle to win; from 10:00, overtime crumbles both castles so every game ends.

Keys: `1`–`9` pick a roster card, click to drop, `R` turns a squad, `I` invests, `U` unlocks the next tier, `G` opens
the castle gun shop, `Esc` cancels. The camera works as in a match: wheel / drag / WASD, `+`/`-`, `F`, and in 3D
right-drag or `Q`/`E` to turn the view. Online games are lockstep: the server stamps every command with a tick ~0.8 s ahead and both clients run the
same deterministic sim up to the server's frontier (`src/shared/tug.ts`, `src/server/tug.ts`).

### Unit cost

A design's cost is not just the sum of its parts. `src/shared/stats.ts` predicts each unit's
**offense** (dps vs a mix of armor, × splash/chain/burn/stun value, × range, × accuracy, × target
coverage) and **effective HP** (hp, shields, armor, evasion, cloaks, flight…), then prices it by
`sqrt(offense × ehp)` (Lanchester's square law) plus a share of parts complexity — so equal-supply
armies are balanced whatever their composition. `scripts/balance.ts` checks this by fighting
equal-cost armies for every module.

A **toughness floor** ("wall tax", `TOUGH` in `stats.ts`) charges very tough hulls for their raw toughness
(hp × armour + shields above ~3000, on a concave curve) when their bare hull is priced below it, with guns on them
counted at half: a weaponless 13k-hp Monolith wall costs ~450, not 180. Ordinary hulls are untouched.
Prices are monotone: adding a part never makes a design cheaper (a design costs at least as much as any of its
sub-designs). The analytic price treats a unit as if it fought alone; `scripts/teamvalue.ts` measures what designs
are worth as part of an army (WAR / RAPM style: context armies, a stock filler as replacement level, Shapley-shared
synergy, `mean + 0.5·(P80 − mean)` over contexts) and fits a correction `analytic × exp(Σ β·features)`
(`TEAM_FIT` in `stats.ts`). That correction ships **off** (`TEAM_VALUE.on = false`); it is tooling for now.

## Code map

| Path | What |
| --- | --- |
| `src/shared/parts.ts` | Part catalog (chassis, mobility, modules, categories) |
| `src/shared/stats.ts` | Design → stats, validation, cost model |
| `src/shared/sim/` | Deterministic battle simulation (fixed 20 Hz tick, seeded RNG) |
| `src/shared/match.ts` | Match rules: rounds, supply, deployment validation, damage, redaction |
| `src/shared/tug.ts`, `tugai.ts` | Tug of war rules (economy, castles, drop zone, commands) and its AI |
| `src/shared/ai.ts`, `starters.ts` | AI decks/deployment (hard mode simulates candidates), starter designs |
| `src/server/` | Async multiplayer HTTP API + JSON persistence + static hosting; `tug.ts`: real-time tug of war rooms (lockstep clock) |
| `src/client/render/` | Procedural part-based unit art, effects, part icons |
| `src/client/audio.ts` | Synthesized SFX + music |
| `src/client/ui/` | Menu, garage, lobby, vs-AI, match (deploy + battle replay), settings |

## Credits

See [CREDITS.md](CREDITS.md).
