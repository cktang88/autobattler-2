# Firing from a moving platform

![A cutter shooting past two heavy vehicles](line.jpg)

This 438-unit battle uses custom loadouts to concentrate thermal, rail, void and prism fire in a single lane. The frame above shows tick 444 with 325 survivors. It was rendered in Chromium at 960 × 540 using the game's 3D renderer at quality level 1.

## From the gun to the target

![Eight successive simulation ticks from a sniper engagement](sniper.gif)

The Hunter fires on a group of wheeled scouts. The clip plays eight consecutive 20 Hz simulation ticks at quarter speed and pauses on the last frame. The old rifle lit up its entire estimated range and sparked at that distance on launch. Now the flash stays on the muzzle, the dart carries the tracer, and the hit event produces the impact. [Inspect the round in flight](round.jpg).

The renderer receives the simulation's lead point with a fire event. It solves for each gun's yaw and elevation in the current parent frame, so roll, recoil, an offset bore and a turning host turret are taken into account. The second gun on a paired mount can aim independently. A bomb bay stays attached to its airframe. Indirect fire keeps its ballistic elevation. The firing position for a rail discharge or lightning arc is sampled after the joints move.

The verification run measured angles from the posed barrel's positive X axis to its designated contact at the firing tick. Across 237 visible non-split beam and rail discharges, the largest discrepancy was under 0.000002 degrees. This measures the orientation of the muzzle locator. It does not measure mesh intersections or include secondary prism rays, unguided spread, arc trajectories or homing missiles.

| Earlier crossfire | Revised crossfire |
| --- | --- |
| ![Bright overlapping rays obscure the guns](before.jpg) | ![Prism rays separate beyond the aperture](crossfire.jpg) |

Both images use the same deployment, tick and camera. A prism forks beyond the emitter. A pulse travels down its path and detaches from the aperture. Continuous cutters keep a narrow core. Shafts sharing a target share a glare budget, so it remains easier to see the contact. [Film and game reference notes](../ground/README.md#firing-reference).

## Scale details

![Kronos, Ironbreaker and Gargantua in front, overhead and rear views](vehicles.jpg)

The inspection shots use fixed poses with shields off. From top to bottom, the new hardware includes the braced actuators and folded armor of [Kronos](kronos.jpg), the fire-control station and cooling banks of [Ironbreaker](ironbreaker.jpg), and the intake housings and split bogies of [Gargantua](gargantua.jpg). The close running gear uses profiled steel links, twin rubber pads, hinge pins and dished wheel rims. Their existing animation drives the added geometry. The tactical detail level retains the simpler belt.

Real-time throughput depends on the GPU. The extra geometry costs triangles even when it shares the same instanced draw. The clip is assembled from simulation ticks rendered on software GL.
