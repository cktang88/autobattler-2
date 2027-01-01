# 3D units

## Thunderhead standard

**Every vehicle, weapon and moving assembly must surpass the [README artillery walker](screenshots/jack.gif) in mechanical credibility and readable detail.** Play the loop before sketching and again beside the finished render. The standard applies to the smallest scout and to the least visible joint on a Titan. Preserve a distinct silhouette from the battle camera.

Watch the gun rotate between the swept shoulders. The breech has space to slide, the parallel cylinders have visible anchors, and each leg narrows from a protected joint to a separate pad. The rack, barrel jacket and painted side panel remain distinct under changing light. Follow that logic through a different design for each role. Use [the playable rig](../src/client/proto3d/foundry/jack.ts) to understand how the parts move.

### Hangar and battlefield contrast

Check the [scout](screenshots/hangar-scout.jpg), [drone](screenshots/hangar-hornet.jpg) and [Kronos](screenshots/hangar-kronos.jpg) against the same 1.8 m crew. Match the scale from the door, tow tractor and work stairs in the [mech-game hangar](https://github.com/cktang88/mech-game/blob/db6b4f23efec281f845543da53ad22bd2d469541/docs/readme/hangar.gif). Use the crew and equipment as fixed references as the bay grows. Park aircraft 1.2 m above the pad measured from the bottom of the solid assembly. The flight shadow extends below the aircraft and must stay out of the lift calculation.

Run `node --test test/hangar.test.ts test/stage3d.test.ts` to check scale, camera and mesh budgets. Capture the actual designer with `scripts/3d/garage-shots.cjs`. Inspect the underside, edges and feet on a dry central pad. Keep light streaks on the outer concrete. Check socket picking, an idle turn, weapon cycling and the range diagram.

Run `FRAMES=1 node scripts/3d/battle.cjs bastion` and compare the [formation](screenshots/foundry-overview.jpg), [front lines](screenshots/bastion-ranks.jpg) and [low view](screenshots/foundry-close.jpg). Resolve opposing teams from roof panels at a few pixels across. Check the distant firing line through haze and smoke. Keep bright effects separate from paint highlights.

### Concept brief for images and modeling

Include the following requirements in every concept prompt and design handoff. Fill in the actual role, weapon, drive, operating envelope and scale.

> Design a working military vehicle for 2100 around its main system. Exceed the README Thunderhead's detail, plausible construction and clarity. Show the same machine from overhead, low front three-quarter and rear, plus the hardest joint under load. Trace the recoil path from the bore through bearings into the chassis and ground. Show how armor clears moving parts, how a crew could service the drive and how the gun can reach a close target. Use directional light on painted steel, brushed moving surfaces and darker seals. Keep team paint continuous across a deliberate panel. Leave room between parts where travel requires it. Give flying vehicles a clear underside view with load-bearing pylons.

### Acceptance review

1. **Match scale.** Compare similar body lengths in pixels, then fill the frame with the weakest component. Check both teams under game lighting. A studio render can hide glare, clipping and poorly seated feet.
2. **Trace the load.** Follow a walker from hip to pin, actuator, ankle, heel and contact pad during lift, touchdown and weight transfer. Check hubs, track return, suspension and tread contact on ground vehicles. Inspect wing roots, gear and ventral mounts on aircraft. Reject repeated capped blocks, decorative black slots, unsupported rods, solid luminous toes and identical enlarged copies of smaller rigs. A visible vent needs a rim, depth and a plausible duct behind it.
3. **Follow the shot.** Watch tracking, charge, discharge, recoil and recovery at normal speed and frame by frame. Inspect a nearby ground target head-on and to each side, then elevated targets. Move a blocked gun to a supported cheek, chin or wing station. Give dedicated anti-air guns an unobstructed upward arc. Verify both barrels of a pair, the line through the bore, blast clearance and the direction of ejection.
4. **Read at distance.** Inspect oblique, overhead and moving formation views. Preserve the main masses and open gaps through LOD changes. Check frame time with the same seed, zoom and hardware. Use merged surfaces for static hardware and retain real hinges on moving assemblies.
5. **Review the result.** Save the comparison and identify exactly where the new build exceeds Thunderhead and where it falls short. Have a second reviewer look for the weakest crop when available. Rebuild weak parts and repeat the same shots. Keep unresolved issues visible in the report.

For current Foundry work start at [the assembly code](../src/client/proto3d/foundry/index.ts). Run the [art skill's capture commands](../.claude/skills/unit-3d-art/SKILL.md). The older concept galleries and feedback history document previous iterations. This standard takes precedence for new work.

## 1. Art direction

Start with the [production frame manifest](../src/shared/frames.ts). The chassis includes its own drive. A gun needs a named station on that frame, even if a different socket has enough capacity. Use `frameErrors` for the finished design and `frameSlotError` for individual fittings. Keep equipment bays separate. Exercise every supported caliber on the new seat, then run `node --test test/frames.test.ts`. The generic simulation validator alone also permits experimental rigs.

- Build the hull around the primary weapon, its mount and clear swept volume. Match secondary stations to their target roles. Give each a structural connection, independent aim where needed and room for recoil.
- Shape the silhouette through the job the machine does. A low crawler needs a different weight distribution from a long-range biped. Check the negative spaces from directly overhead.
- Define a hierarchy of main armor, thinner overlapping service panels, fasteners and exposed mechanisms. A flat decorative stripe or dirt texture cannot repair an unconvincing profile. Use worn edges sparingly where materials touch.
- Keep optical glass, running lights and heated metal localized. Preserve detail in highlights under both studio and battle lighting. Compare a cold barrel, its charge cycle and the cooling muzzle.
- Show bore depth, recoil guides and the difference between a moving receiver and its stationary shield. Scale the weapon to the role. Extra room on a large hull can house feed systems, traverse motors and protected cassettes.

## 2. Legacy renderer architecture

The following registry, leg, simplifier and budget notes describe the alternate vehicle set selected by `?foundry=0`.


```
src/client/proto3d/
  units3d.ts        buildUnit(design): hero pick + scaling, pods, chassis + mobility, turrets, torso, zfix, skin
  geo.ts            Bld: per-material geometry builder (box, slab, cyl, lathe, loft, strut, g); merge + SIMPLIFY at mount
  zfix.ts           z-fighting fix pass (run once per built unit)
  materials.ts      shared per-team "uber" material, role rows (kit.*)
  surface3d.ts      triplanar surface skins (layers, L0/L1/L2 tables)
  weapons3d.ts      buildTurret: rig groups, sizing, family dispatch (W25 families first)
  weapons/          wkit.ts (barrel, mechHousing, finishHousing, helpers), w2500.ts (families), legacy guns/launchers/...
  chassis/          registry.ts (READ ITS HEADER), one builder per shape/id, shapes.ts + hs-kit*.ts helpers
  mobility/         legs.ts (biped / spider / bug legs, legStance), tracks.ts, wheels, hover, ...
src/shared/mountgeo.ts   mount points shared with the sim (MOUNT_PTS / FOOT_MOUNTS / PART_SHAPES)
src/client/render3d/     game renderer: units-adapter.ts (instanced rigs from a template unit), UnitStage3D.ts (garage)
```

- Frame: +x = nose / muzzle, +y up, +z right; 1 cell = 1 unit.
- Turret rig groups: `yaw` (traverse) > `pitch` > `recoil` > `spin`; static parts merged per material per group
  (`C.b` yaw, `C.p` pitch, `C.rc` recoil, `C.sp` spin). `C.muzzle(x,y,z)` adds a muzzle point; the game fires
  effects from the muzzle's world position.
- **Moving weapon parts** live in pitch coordinates. On the Twin 120, the second tube and
  its recuperator rods use `C.second`. Register that muzzle second. Each shot advances the barrel
  index once, so the flash and the slide use the same tube. Use `C.action` with `C.travel` for
  a separate translating part such as a feed shuttle, breech gate or focusing lens. It opens
  after the initial stroke and closes before the barrel returns. Keep the rails on `C.p`.
- **Suspension** moves `Unit3D.body` around a pivot above the ground. Attach feet and running gear
  to `root` so the contact patch stays fixed. The oscillator and slide clocks belong to each rig.
  Keep shared templates at rest. Test with `node --test test/ammo3d.test.ts`.
- **Inspection** in the 3D designer uses **Cycle** to move the selected weapon or the whole
  battery. This is a slow dry cycle. Check flash alignment and smoke in battle. For repeatable
  close and overhead images run `OUT=/tmp/inspection node scripts/3d/review.cjs warden twin120`
  with Playwright Chromium installed.
- **Mass combat** uses the production battle simulation and field renderer. With Playwright
  Chromium installed, run `OUT=/tmp/battle node scripts/3d/battle.cjs bastion`.
  Substitute `basin`, `plains` or `steppe` to check the other surfaces. The default
  fixture deploys 466 units and steps to tick 350 before capturing the engagement.
  Set `SEED`, `TICK` and `FRAMES` to vary the simulation, starting tick and frames per angle.
  Compare consecutive ticks at fit, 2.15×, 11× and in director mode. Allow the first frame of each angle for shader
  compilation and detail changes. The JSON reports all passes including shadow casters.
  CPU readback serializes each measurement. Use live frame timings on the target GPU to
  establish playable FPS. Visual particles use independent randomness and can vary between runs.
- **Placement** uses world-cell coordinates for both teams. The formation footprint stays on
  the grid while the fitted hull may overhang it. A chevron points toward the opposing line.
  The cross marks a blocked drop. Inspecting a hostile unit should show its footprint without
  a blocked-drop cross. Test with `node --test test/deployment3d.test.ts`.
- **Standard ground mounts** (`shared/mountgeo.ts` `DRAW_D`): one drawn housing diameter per
  size class on fixed-class mounts, regardless of which gun leads. S 0.75, M 1.5, L 3.0, XL 5.25 cells (each class twice the one
  below, XL 1.75x L: classes must read apart at a glance; titans are built round guns this big) (calibre moves it a
  little inside the class: sqrt of weaponD / slotD). The same gun is the same size across standard mounts, so players read
  weapons by size. A hull gets its integrated look by being designed round its biggest slots (its 1-2 main weapon
  slots, which are the bigger classes) with everything else fitting round them, NOT by inflating the main gun.
  The weapon body's armour level (`C.arm`) also follows the size class only.
- **Weapon fits** use `weaponFitError` and `maxWeaponsFor`. Sizes 1–3 take one weapon or two with the
  same part ID. Giants can mix two weapons and titans can mix three. Citadel and Superfortress can
  take four as two matched pairs, including four identical weapons. Other sockets take support parts.
  Follow the fitted positions returned by `drawnSeats` when animating or editing a battery.
- **Independent arms** on ground Strider and Warlord use fitted shoulder and forearm bearings.
  Physical seats 1 and 2 are wrists, 0 and 3 are shoulders. Matched weapons take the wrists, moving
  displaced utilities to free shoulders via `drawnSeats().limbs`. Its `armRadius` sets the fitted size once for the
  3D builder and garage. Keep `PART_REST` in sync with `footart.ts` and verify `test/mountgeo.test.ts` and
  `test/turretseat3d.test.ts` after moving a limb. These rigs aim independently and have no `TORSO_SEATS` entry.
- **The hull follows its guns**: a hull must be big enough for the class housings it carries (an M housing is 1.5
  cells, so an M-carrying hull is >= 2 cells wide). Resize the footprint in `parts.ts` when it isn't (the art box may
  not overhang the footprint: a test enforces it); carriage, longarm and hunter went from 1 to 2 cells wide for this.
  Audit: fill every hull with typical weapons and check housing overlap / housing vs hull width.
  `node scripts/3d/weapon-size.ts` prints every weapon's rest-pose box at its class (width / height as a multiple of
  `DRAW_D`; most guns are ~0.6-1.0 wide and ~0.3-0.6 tall): keep side parts (wings, fins) inside the housing's width
  and launchers low (the 16-cell battery lays its cells 2 high, the cruise / nuke missile lies nearly flat in its
  cradle) instead of scaling the weapon.
- **Matched guns** on standard small ground hulls share a saddle. `drawnSeats().twin` is the
  lateral offset from the traverse axis to each receiver. Both barrels share aim and recoil independently.
  Dedicated torso, aircraft and limb layouts have their own supports.
- **Where a gun is drawn is where the sim fires it from.** `shared/mountgeo.ts` `drawnSeats(design)` is the one
  placement both sides use: hero pick (biggest `weaponD`), hero into the primary seat, pods, clash relocation, with
  `DRAW_D` and `TORSO_HULLS` kept in shared code so the server's sim sees the same data. `fireOffsets(design)` turns
  it into firing points (a pod sits on its hero's flank, `podSeat`); the battle sim (`battle.ts`) and the range tools
  (`fieldtools.ts`) use it. The view launches from the posed 3D muzzle. Torso hulls place guns in their own builders, so their
  firing points come from `TORSO_SEATS`, measured from the 3D build by `scripts/3d/torso-seats.ts` (keyed by role or
  by slot, whichever the builder places by). **After changing a torso builder's hardpoints, re-run that script and
  paste its table** (`node scripts/3d/torso-seats.ts`, ~5 min; `ONLY=titan` for one hull). Check with
  `node scripts/3d/mount-drift.ts` (`RAND=1` for every hull with random fits; flags weapons > 0.5 cells off) and
  `test/firepoints.test.ts`. An empty garage socket is drawn where a gun put in it would sit (`slotSeat`).
- **Mech torso mode** (`ChassisOut.torso`): the chassis builds the upper body into the hero's yaw group, so torso
  and weapons twist together (a mech, not a turret on a box). It returns weapon hardpoints in the yaw frame:
  `hp[0]` = hero trunnion (its pitch group moves there), `hp[1..]` = pods; `at` moves the twist pivot. units3d
  drops the hero's ring / yoke / pod brackets; weapons keep their class size. The torso group is tagged `userData.torso` so the
  garage socket / highlight skips it. Example: `raider` in `chassis/mechframes.ts`. Declare the chassis with
  `registerTorso(id)` (registry.ts): then ALL its secondary weapons ride the torso as pods at your hardpoints, and its
  utilities / armour / shields ride it too (they turn with the torso: place them with `up[j]` for each `utilR[j]`, else
  units3d spreads them over the back of the torso's top; they are never seated on the static lower body)
  (weapons: any size, any anatomy, up to 6), so the sim's mount table no longer decides where a gun is drawn: design the
  hull, housing and hardpoints round the fixed-size weapons, never the other way round.
  Big hulls use it too (arachne mantle, broodmother howdah in `giants.ts`): `chassis/torso-kit.ts` `torsoSlots(c)`
  tells which design slot is the hero and which slots ride as pods (so the torso builds a sponson / arm only for armed
  slots), `torsoHP` turns a per-slot base table into the hp list. Lay the slots out in world cells round the class
  housings (XL 5.25, L 3.0, M 1.5: centre distance >= 0.9 x the radii sum, or stack them in tiers with clear air between
  housings), and keep the static body under the torso's sweep low (raise the swivel on a neck if an abdomen / knees
  would cut through it). The torso takes the hull's surface skin (skins.ts), not the turret's (no collar hazard bands).
  Titans use it too, each round its main gun: the Titan Walker (`titans.ts`) carries the XL on a right-shoulder
  saddle (a titan fist hangs as a right arm instead), the L as its left forearm; the Lance (`titans-lance.ts`) is the XL
  laid in a long keel between two trunnion cheeks with a command tower at the breech; the Monolith
  (`titans-monolith.ts`) twists its whole casemate, the L lying in a slot cut into its front between two shield horns.
  `titans.ts` `shiftTo(t, pivot)` wraps the torso Bld so the upper body is authored in hull coordinates (one builder for
  the torso and for the static fallback when there is no torso: all-utility fits, flyers). Utilities stay static: seat
  them outside the torso's sweep (or the fit audit flags them against the hero's yaw origin).
  More examples: the walkers in `chassis/walkers.ts` (mantis, arachnid; shared `torsoOut()` helper, which
  also builds the torso static when a fit has no weapon so all-utility fits still have a body).
  Torso lessons:
  - `hp[0]` is the hero's PITCH point, `hp[1..]` are the pods' YAW origins: a pod still has its own black turret ring
    (now a slim octagonal swivel well, 0.5 r: S ~0.38 cells wide, M ~0.75 wide) and its trunnion sits ~0.16 (S) / 0.27-0.47 (M) above it.
    A ring standing on a narrow forearm reads as a "disc on a box": sink it instead. Put the pod's yaw origin ~0.4 r
    below the top of a forearm / shoulder bay / cradle at least 1.5-1.7 r across, so only the ring's lip shows, and give
    the hero a matching lip so paired guns sit alike (arachnid).
  - Two S guns cannot sit side by side on a 1-cell hull (2 x 0.75 + a body): put them on the centre line one behind
    the other instead (mantis: chin gun under the head, second gun on a dorsal hump).
  - Arm guns: trunnion just outside the chest flank (z ~ 0.3 + 0.78 r), the chest narrow at gun height and the
    shoulders / pauldrons widening above the gun: top-heavy without the gun clipping the body.
  - Utilities stay static at their own mounts while the torso twists. Put the twist pivot (`at`) right under a utility
    socket so its module stays on the torso's axis (crab: pivot under the light slot, the rig on the crest), or carry
    the utility on a static frame above the torso's sweep (aegis: a rear gantry over the gun's breech); only fall back
    to a mast / stub at the mount (walkers).
  - Even single-gun vehicles use torso mode when the gun's surroundings must turn with it: a field gun's shield and
    trunnion cheeks (carriage), a casemate's gun walls (juggernaut). An M housing is ~1.6 cells long: anything static
    within that radius of the pivot and above the deck clips the breech when the gun traverses.
  - Flying titans: a titan-class GROUND hull on air mobility (gravlift / jet; units3d `liftedTitan`) is not an
    airframe. Its weapons keep their DRAW_D class size and turn (no 1.1 hardpoint scale, not `fixed`), and a torso hull
    keeps torso mode exactly as on the ground (hero at class size, pods on its yaw, utilities riding the torso). The
    chassis builds its non-legged lower body and returns `ChassisOut.lift`: `titanLift` (hs-kit-titan.ts) hangs
    outrigger grav nacelles / stern thruster cans off the hull; the citadel puts grav emitters under its bastions and
    towers. Smaller flyers and air-domain hulls keep the aircraft hardpoint scale.
- **Mount points are shared with the sim** (mountgeo.ts). You may move a chassis's mounts when the anatomy needs it
  (keep them inside the footprint, keep count and classes, run the mountgeo / turretseat tests).
- The game (`render3d/units-adapter.ts`) builds one template per (design, team) and instances it; nodes under a
  turret's groups are dynamic. Anything you hang under a turret group moves with it.
- The garage socket rings (`UnitStage3D.buildMounts`) use the weapon's OWN parts only (not pods riding it, not a
  torso) and sit over the trunnion when a weapon hangs off a torso. Keep that in mind when you add parts to a yaw
  group: tag non-weapon parts (`userData.torso = true`).

### Legs
`mobility/legs.ts`: biped thighs / shins / feet (`hsThigh` / `hsShin` / `hsFoot`) are layered armour segments over
a dark core, big hip / knee drums, bright rams, stepped feet. `legStance`: biped `hipY = 0.56*m + 0.14` (tall
stance: thigh and shin both read), bones 1.12x the hip height so the knee always bends forward. Chassis that place
their own hips (`ChassisOut.hips`) set the leg height: hips set too low make short stubby legs.

**Leg count.** Big walkers use six legs (front, middle, rear with clear air between them), not eight: eight read as a cramped fringe (broodmother, arachne, centipede were cut to six, legs a little thicker to carry the load).

**Gait (no skating feet).** Every leg (legs.ts `makeLeg`, titanlegs.ts) steps with `gait()`: for the first `duty` of
its cycle (`dutyFor`: bipeds 0.6, always a foot down; spiders 0.55, tripods) the foot slides back linearly under the
hull, i.e. it stays put on the ground while the body walks over it; then it swings forward on an eased lift arc. The
clock is the odometer (units-adapter `phaseFor`); `cadence()` scales the step rate so the planted foot's speed equals
ground speed, counting the game's `bodyScale` model scale and a stride capped by hip height (a short-legged walker
steps faster, it doesn't skate). Feet follow the travel direction in the hull frame (a spider strafing, legs backing
up). No twitching: the rig steps when the sim says it moves or the body travels at a real pace (> 0.3 cells/s: shoved, knocked back), never on sub-pace jitter (separation nudges, interpolation noise); a stop-start keeps the walk 0.3 s; reversing runs the gait backwards along the same stride axis (a signed odometer) instead of swinging every foot round 180 deg, and the axis itself turns slowly. Legs hang mid-leap.
Check: `node scripts/3d/foot-slip.ts` (`WAY=1.57` sideways) and `test/walkers.test.ts`: planted-foot ground speed
must stay near 0 (the old sine gait ran backwards: planted feet moved WITH the body, skating at ~1.3x walking speed).
Sim side, spider legs ('omni') sidestep across the line of fire while holding at range (battle.ts `sidestep`).

- **The tug of war castle** (`chassis/castle.ts`, design id `tug-castle`: a Monolith on an anchor in the sim) is its own
  model: the side's mothership set down for good as a forward base (wedge carrier hull on four splayed landing legs,
  bow ramp down as the gate, folded wings planted as rampart walls, cooling engines, an off-centre command island, the
  glowing reactor ring on the spine as the thing worth defending, a camp of crates and fuel tanks). It is drawn 15%
  past its 7-cell footprint (the drop zone keeps a clear ring round it) and builds its own footing (`ChassisOut.ownGround`
  skips the anchor's plinth). It swaps its one gun during a game for any weapon of any class, so its gun cupola is the
  one housing that follows the gun: radius / height from the gun's `DRAW_D` (S ~0.6 .. XL ~3.2 cells), on a raised
  drum for big guns. The gun keeps its class size. proto3d lab: `castle:anchor:0:<gun>|-`; the zfight scan covers it
  with a gun of each class. Everything round on it is really round (36-point hull sections, 40-48 segment lathes,
  lathed tori for glow rings, continuous skin-following glow bands instead of strut chains), and it opts out of the
  default simplification (`Bld.simp` 0.0008, see section 3) and of the far LOD build: ~25-28k tris.

---

## 3. Legacy triangle budgets and mesh simplification

- Budget per unit incl. weapons and gear: **S1 <= 15k, S2..S5 <= 30k** (registry.ts). Spend it on shape (bevels,
  layered plates, smooth curves), not greebles.
- **Every merged mesh is simplified at mount** (`geo.ts`, meshoptimizer):
  1. weld vertices per part (exact position + part id `mid`, so parts / colours never merge),
  2. `MeshoptSimplifier.simplify` down to a geometric error of `SIMP` x the mesh's extent (default **0.004**),
  3. rebuild normals with a **40 deg crease angle** (hard edges stay hard, curves stay smooth), un-index.
  4. For painted meshes, `edges.ts` computes three distances per vertex on the final triangles. This keeps
     chipped highlights off internal diagonals and smooth curves. Distant units use a constant attribute
     value to skip the adjacency pass while retaining a shared shader layout.
- Result: about **1/3 fewer triangles** across the roster (311k -> 208k). Not 1/4 of the original: the models are
  hard-surface, so most triangles are hard edges and bevels that ARE the detail. Measured:
  - keeping every hard edge as a seam: only 14-23% saved;
  - welding by position and letting the error decide: 0.003 -> 0.72, 0.005 -> 0.60, 0.008 -> 0.44;
  - 0.005 erased a thin support under a helicopter pod (turretseat test failed); 0.004 is the safe default.
- Knobs: `setSimplify(err)` (geo.ts), `?simp=<err>` / `?simp=0` on proto3d.html for before / after renders.
  `scripts/3d/tri-budget.ts` prints roster totals at several errors.
- The error is relative to each merged mesh's extent, so a large hull loses the most curvature: on the 8-cell tug castle
  0.004 turned 40-segment circles into ~9-gons. A builder can lower it for its own meshes (`Bld.simp`).
- Weapons self-reduce detail on big units (`detail()` in w2500: S3/S4 ~0.6 segments, S5 ~0.5).

---

## 4. Z-fighting (flicker)

Symptom: "two solids colliding and overriding each other's texture in spots", flickering as the camera moves.
Cause: faces of different parts in exactly the same plane, facing the same way, overlapping (a glow strip laid
flush on a plate, two blocks sharing a face, a collar flush on a deck). The depth test can't pick one.

- `zfix.ts` runs on every built unit (units3d, after assembly): buckets all triangles by world plane, finds
  overlapping pairs from different parts and lifts them apart 2 mm per step along the normal: in each plane the
  faces are sorted largest first and each sits one step above the highest overlapping face before it, so chains of
  three or more stacked parts (megatracks' track pods) all get distinct heights in one pass; it repeats until nothing
  moves (max 4). Every starter scans at 0 pairs.
- Still author cleanly: inset or proud details by a visible amount instead of exactly flush.
- Check: `node scripts/3d/zfight-scan.ts` (expect 0 or a few tiny pairs per design).

---

## 5. Additional legacy workflow

1. Look at the references (docs/inspo, research). Write down the concept per hull in one line: what carries the
   weapon, the silhouette from the side and from the top.
2. Build: `npm run build:proto3d` (writes `public/proto3d.js`, which IS committed: rebuild and commit it with your
   changes). Serve: `cd public && python3 -m http.server 8766`.
3. Render several views in one browser session with `scripts/3d/shots.cjs` (see its header). Always look at:
   a close 3/4 front at low tilt (10-25 deg), the back, the top-down (tilt ~80), and **game zoom** (d ~ 14-22,
   tilt ~57). Make a contact sheet (PIL) and actually look at it. Compare against Thunderhead and repeat the acceptance review above.
4. Check the garage too: `scripts/3d/garage-shots.cjs` (socket rings on the weapons).
5. Checks: `npx tsc --noEmit`; `node --test test/turretseat3d.test.ts test/mountgeo.test.ts` (floating turrets,
   mount geometry); `npm test` before pushing. The sim test "120v120 stays fast" is timing-based and fails on a
   loaded machine (parallel agents rendering): re-run it on a quiet machine before blaming your change.
6. Budget: `node scripts/3d/tri-budget.ts` / the tri count `shots.cjs` prints; flicker: `scripts/3d/zfight-scan.ts`.

### Pitfalls
- `lathe` does not close open profiles: add the closing point (e.g. `[Ri, 0]`) for hollow shapes.
- swiftshader renders take minutes under load: load once with `&freeze=1` and call `renderOnce()` per view
  (shots.cjs does), use long timeouts, never one browser per view.
- Camera framing: pass explicit views (`setView(x, z, dist, tilt, yaw, targetY)`); the default framing crops big
  units.
- Torso mode drops the hero's own yaw base (ring / lower housing) but pods keep theirs: when the hero and a pod stand on
  mirrored stations (saucer sponsons), model a base block under the hero's station so both guns look alike, and put
  the hero's hardpoint at station + its trunnion height (~0.38 r for guns, ~0.62 r for launchers / melee).
- Many same-class guns on a narrow hull: stagger them (centipede: alternate sides 0.6 cells off the centreline, cars
  0.71 apart) and step their heights toward the rear (superfiring) instead of shrinking or overlapping them. Mounts
  riding animated parts use PART_REST for simulation. Measure changed rest poses against the model, then run
  test/mountgeo.test.ts and test/fire-control.test.ts.
- Titan footprints: the sim's gather margin (battle.ts MAX_RADIUS) is the biggest hull's bound, and a non-square
  footprint's bound is its full diagonal (a square one is just its side): enlarge a titan to a SQUARE footprint
  (citadel 10x10, like the arachne) so the margin does not grow. A hull's hardpoints and drawn L/W follow its art box
  (`ChassisDef.art`), so lay the anatomy out in art-box cells. Twin XL side by side need ~5.2 cells between centres:
  the citadel's two 5.25 housings ride two 2.3-radius bastion drums all but touching on the centreline, and its keep
  is tall enough that the giant gun superfires over them. In torso mode the hero's own body is narrower than DRAW_D
  (the titan gun's pitch group is ~3.5-4 wide): measure it (`Box3` of `turret.pitch`) and lay the cradle round that.
- Parallel agents: give each its own git worktree and render port, a written brief (concept rules + references +
  workflow), and tell them which shared files they must not touch. Merge their branches one at a time, re-run the
  tests, rebuild the bundle.

---

## 6. Feedback history (what the user asked for, in order)

Brighter explosions / fire / sniper shots / tracers -> replace the "electro" skin (high-tech + dull-metal skins) ->
hulls must be assemblies of distinct parts -> weapons too small: the main weapon must dominate, weapon locations
designed into each hull -> no turret ring overhang -> weapons year 2500, hollow barrels, length by calibre ->
integrated weapon housings sized by chassis -> each unit built around ONE weapon system, extras ride it ->
railgun: real rails, sizzling energy, wings -> denser, cooler weapons; legs like real mech legs; hulls integrated
and vertical; not low-poly; 30k budget and simplification -> flat hulls should become vertical bodies / mechs,
diverse, built around their weapons -> research real mech games (War Robots, Star Wars, BattleTech): look cool,
deadly, imposing -> fix flicker and garage sockets -> write all of this down (this file) -> the same weapon must be
the same size on every hull (size by class), hulls integrate by designing round their 1-2 main (bigger) slots. ->
no texture-painted colour panels ("Mondrian blanket"): colour and depth come from real parts, like Mechabellum's Mountain.

---

## 7. Firing effects match the guns

[Six firing captures from Sea Bastion](screenshots/firing-stations.jpg)

[Rear contact review of all 41 chassis](screenshots/fire-review/)

The simulation samples the assembled vehicle at 16 bearings, 16 distances and two target heights. The production rig checks the selected tube again after recoil, suspension and traverse, against the articulated hull and adjacent weapons. A simulation gate holds fire before expenditure. A last-moment render veto only suppresses the visible discharge. Treat a veto as a failed review even when another shot clears later.

After changing a mount, silhouette, weapon or allowed fit, regenerate the scan and review both contact directions. The scan uses the lower-detail meshes and the first tube. The articulated check uses the actual indexed tube. Both have to pass. Each drill starts with one representative fit per chassis. Inspect other fits and intermediate bearings separately.

```sh
node scripts/3d/fire-lanes.ts > /tmp/lanes.ts && cp /tmp/lanes.ts src/shared/sim/lanes.generated.ts
node --test test/bore-clearance.test.ts test/booster.test.ts test/beam-channels.test.ts
OUT=/tmp/rear node scripts/3d/arc-review.cjs
OUT=/tmp/tools node scripts/3d/arc-review.cjs crab:claw crab:drill
INSPECT=1 OUT=/tmp/rigs node scripts/3d/review.cjs crab:claw crab:drill juggernaut:plasmaorb
node --test test/low-profile.test.ts
FRONT=1 OUT=/tmp/front node scripts/3d/arc-review.cjs
```

Check the [tracked vehicle comparison](screenshots/low-profile.jpg) against the actual deployment grid. The close camera fits each vehicle separately. Measure frontal area at a fixed world scale and check the simulation footprint separately. For the breacher, follow the wrist from rest to impact and back. A target approaching from behind must draw the nose around before either tool deals damage. For the Juggernaut, look for daylight between the plasma muzzle and the opposing hull on the first discharge.

Fit the same gun to different frames and compare their overhead silhouettes at about 100 pixels in grayscale. The mount position, shield, feed and deck cutouts should identify the chassis. Repeat with the camera close enough to see the joints. Watch the Crab turn its hull at its inboard stop. The trunnion must stay seated as a target crosses the filter or rear fan. Use a lower deck channel, offset cheek or restricted traverse for clearance. An eccentric barrel, mechanical rocker or suspended mount needs a clear path throughout its stroke. Never translate the whole race vertically to obtain a firing angle. Rebuild pins, stops and lane masks after any change to a firing pivot. Check the underside of the receiver against the deck as well as the projectile path. Follow the Siege Platform’s toothed sector through elevation and the Monarch’s sled through recoil. On the [Warhulk](screenshots/warhulk.jpg), verify the forward guns have a supply path and the two side guns leave no empty turret ring.

```sh
OUT=/tmp/mounts node scripts/3d/review.cjs crab:napalm juggernaut:napalm colossus siegeplat goliath:avenger,cannon goliath:skyfortress,heavyflak goliath:inferno,tesla
OUT=/tmp/fan node scripts/3d/arc-review.cjs crab:incendiary crab:napalm
```

Set `POSE_ONLY=1` for a faster check of the submitted transforms without writing the images. A missing trigger, obstructed line, veto or withheld projectile fails the run. Check `review.json` for the affected mount. Inspect the [Strike Jet release](screenshots/strike-jet-release.gif) frame by frame. Require an unlit case first, clear daylight between nozzle and tube when the motor lights, and no recapture by the wing as it banks.

Run the short camera check with Playwright and Chromium installed. Omit `QUICK=1` to inspect approach, traverse, recoil and recovery through the longer sequence.

```sh
QUICK=1 OUT=/tmp/discharge node scripts/3d/battle.cjs --giants rifle goliath flak jet bomb strategic lance
node --test test/projectile-launch.test.ts test/fire-control.test.ts test/walker-clearance.test.ts test/flight-stations.test.ts
```

Before filming, run `node scripts/3d/muzzle-audit.ts` with the affected chassis IDs. Compare the [working face and charge sequence](research/weapon-art.md#when-an-emitter-reads-as-a-lamp) with power off, at maximum current and after release. Preserve individual lenses at peak brightness and keep the exterior lip visible. A fixed colored cap or a muzzle flash covering a plugged bore fails review.

The recorder compares each newly visible projectile with the posed muzzle or release shoe on that frame. A distance over 0.001 cell fails the capture. The `alignment` field in each vehicle’s `stats.json` is the dot product of the bore axis and initial direction. A single direct shot should be close to 1. Pellets can spread. Instant beams have no projectile sample, so inspect both ends of the beam in the frames.

The Warden, Warhulk, Heavy Helicopter, Strike Jet, Strategic Bomber and Delta Wing all measured zero launch offset on their first discharge in the seed 5 review. The Lance crop was widened to retain the tip of the accelerator. The most crowded view is the Heavy Helicopter at ignition, where the flash briefly hides detail between the rotor masts. Check the frames on either side as well. The clearance tests cover approaching targets, outward fire, rotor sweeps and downward releases. They do not certify every rearward angle or overlapping target.

- Keep ground rocket pods on their loft through the full ripple. Inspect the last tube as well as the trigger frame. On the Centipede the forward rack must clear the cab and the rear rack must clear the next car. See the [12-round launch](screenshots/fire-review/mlrs.jpg).
- Keep the trigger's `shot` ID on its projectiles. Resolve the barrel once, after traverse, suspension, drum rotation and recoil. Each subsequent rocket takes the next tube. A cluster shell's secondary fragments start at the split.
- Ground attack aircraft use clear nose or ventral arcs. Gravity stores leave from the casing center without a recoil impulse. Airborne grenade launchers depress toward the target. Reserve dorsal and mast mounts for air defense.

- **Artillery shells leave along the barrel.** Use [the shared rise and pitch](../src/shared/sim/artillery.ts) at the actual target distance. The mortar and firebomb have extra loft. The grenade launcher has a flatter trajectory. The shell follows a quadratic Bézier arc along the visible bore tangent, timed by simulation progress. At close range, a casing crossing the last span can meet a moving plate or pass through the gap under a walker.
- **Judge power at equal zoom.** Follow the [matched-camera firing drills](research/weapon-response.md) to compare W1 through W5. Use emitted work per discharge and the fitted weapon class for flare, plume, travel and recoil. Check that a scatter cartridge has one release, each pellet leaves a smaller mark and an upgrade still changes a capital weapon. A persistent beam should stay on its moving contact across damage ticks. Inspect a ground miss, direct hit, shield intercept and the first frame after a replay seek.
- Visible ammunition is built into `C.am` (warhead tips in launcher cells, the missile on a cruise / nuke erector,
  bombs on a rack): it becomes `Turret.ammo`, and the game hides it when the weapon fires (`Rig.spent`) until the
  weapon has reloaded (its cooldown / reload). Any new launcher family must put its rounds in `C.am`, not `rc`.

## Surface and effects references

- [CROWS](https://en.wikipedia.org/wiki/CROWS), [CV90](https://en.wikipedia.org/wiki/Combat_Vehicle_90)
  and [M109](https://en.wikipedia.org/wiki/M109_howitzer) show how a mount changes with vehicle
  scale. Look at the open space around the weapon, the placement of optics and the transition
  from painted housings to exposed sliding metal. The source and image notes in
  [3d-turret-demo](https://github.com/cktang88/3d-turret-demo/blob/HEAD/TURRET_REFERENCES.md)
  cover the reference vehicles.
- [Mech-game](https://github.com/cktang88/mech-game) uses separate clocks for the heavy cannon
  slide, breech and tray. Its mech material separates paint, primer and exposed steel.
  [Tower-defense](https://github.com/cktang88/tower-defense) reduces specular shimmer at distance.
  Here the shader uses local texture footprint and normal variation to soften highlights. Edge
  distances come from mesh folds so wear follows the real silhouette.
- [pmndrs postprocessing](https://github.com/pmndrs/postprocessing) documents the benefit of
  keeping HDR until output. [Three.Quarks](https://github.com/Alchemist0823/three.quarks)
  illustrates particle batching. The game uses its Three.js composer and custom batches.
  Keep scatter in the half-resolution bloom pyramid before tone mapping, the outline before
  final grading, and health bars outside the effects chain. Check direct rendering as well,
  since adaptive quality can disable postprocessing entirely.
