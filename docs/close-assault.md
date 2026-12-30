# Close assault

Outfit a light, fast frame with a striking tool and put it on the flank of the enemy gun line. A group of Scouts can reach the line first. A Bunker Crawler can take a longer approach to a hard target. Give either one a clear route around friendly armor. Bring ranged cover against aircraft.

| Frame | Tools | Drive speed | Extra armor |
| --- | --- | ---: | ---: |
| Scout | Nose ram | +10% | +2 |
| Needle | Buzzsaw, shock prod or ram, single or matched pair | +75% | +4 |
| Outrider | Chainsaw or plasma blade, single or matched pair | +80% | +3 |
| Bunker Crawler | Claw, drill or hammer | +55% | +2 |

All fitted weapons must be melee tools. An empty second wrist is fine. Equipment bays still accept armor and utilities. The drive bonus applies once, before the load penalty. Pursuing a target adds a separate 35% sprint. The heavier frames keep their guns.

## Why four frames

Three examples from Mechabellum all have a listed base speed of 16 m/s. The [Crawler](https://mechabellum.wiki.gg/wiki/Crawler) attacks in groups of 24 and hits a single target every 0.6 seconds. The [Rhino](https://mechabellum.wiki.gg/wiki/Rhino) attacks alone with a 6 m splash every 0.9 seconds. The [Sandworm](https://mechabellum.wiki.gg/wiki/Sandworm) has a 12 m splash and 2.5 seconds between strikes, with burrowing to protect it during the approach.

The lesson for Ironclad is that a close fighter needs a reliable way through the first volley. We kept a fast drive, a protected approach and different attack rhythms. Each tool still needs a physical route to the target. A ram turns toward the victim before striking. Independent wrists can reach different points on a sloping guard.

## Reproduce the balance check

Run from the repository root with Node 22.18 or later.

```sh
RUNS=6 AI=128 node scripts/assault-check.ts
node --test test/assault*.test.ts test/tool-contact.test.ts
```

The six-seed check covers 14 builds against nine ground formations from the AI pool, playing both sides. That gives 108 battles per build and 1,512 in all. Formation costs differ by at most 5% of their mean. The table shows the range of results across fits, rounded to the nearest percentage point. A contact means at least one attacker dealt melee damage. The time to first hit excludes games with no contact.

| Frame | Win rate | Contact | Time to first hit |
| --- | ---: | ---: | ---: |
| Scout | 54% | 99% | 5.6 s |
| Needle | 48–60% | 96–100% | 8.0–9.6 s |
| Outrider | 44–53% | 96–98% | 8.6–8.9 s |
| Bunker Crawler | 54–58% | 100% | 8.6–8.9 s |

These are ground-only drills against fixed formations. Terrain, screens, mixed armies and upgrades change the outcome. A squad can get a hit while losing much of its strength on approach. For instance, 39% of individual dual-ram Needles swung at least once. The script reports that share separately, alongside the fraction of starting HP still in the fight at first contact.

The AI check measures normal opening purchases separately. Of 128 sampled decks, 86 offered a melee option. The normal AI bought one in 32 openings and devoted 6.6% of its opening purchases by value to them.
