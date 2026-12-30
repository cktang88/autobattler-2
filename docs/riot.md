# Clearing a swarm

Open **Loadout**, search for **Riot**, choose a vehicle and select the deck slot it should replace. The starting deck already has Riot Guard and the dedicated Skywall anti-air battery. You can also build a lighter single-gun version of each in the Unit Designer.

## Pick the ground screen

| Loadout | Supply | Reach | When to use it |
| --- | ---: | ---: | --- |
| Guard | 110 | 40 m | Guard both flanks with two vehicles. Each has two scatterguns firing eight pellets apiece. Let the rush come close, since pellets lose damage over distance. |
| Dynamo | 110 | 40 m | Break a shielded group. Each coil arcs across up to four separate targets, briefly stuns them and does triple damage to shields. The chain can reach aircraft. |
| Quake | 100 | 40 m | Keep light melee units away from your guns. The barrels alternate. Each shell slows and pushes enemies within a 10 m radius. Shields block the shove. |
| Barrage | 90 | 15–50 m | Fire over a friendly screen. Each launcher lobs four grenades with an 8 m blast radius, then takes 4.5 s to reload. Leave room to fall back. |
| Darts | 140 | 40 m | Enfilade a column. Each gun sends eight piercing flechettes through successive hulls. Face down the long axis of the formation. |
| Rotary | 70 | 40 m | Hold a lane under sustained fire. The barrels need 1.5 s to reach full rate and wind down between contacts. |

A purchase gets you one twin-gun vehicle except for Guard, which comes in pairs. Every Riot hull deflects four damage per non-fire hit. **Torchbug** bypasses that protection. Back the screen with a longer gun if you see flamethrowers or skirmishers. **Skywall** costs 80 and takes the same hull in a different direction. Its two quad 20 mm mounts engage aircraft only, out to 45 m.

## What happened at equal supply

These are wins out of 12 battles per matchup. Each side spends the same amount on one design. The budget varies by pairing so neither side gets a partial squad or spare money. A win here measures the whole purchase, including how many vehicles it buys.

| Riot | Buzzsaw | HMG | Twin MG | Scatter | Gnasher | Ram | Shock | Torchbug | Ironclad | Tankbuster | Specter |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Guard | 12 | 12 | 12 | 12 | 12 | 12 | 7 | 0 | 0 | 0 | 0 |
| Dynamo | 12 | 12 | 12 | 12 | 12 | 12 | 2 | 0 | 2 | 0 | 0 |
| Quake | 12 | 12 | 12 | 12 | 7 | 3 | 1 | 0 | 0 | 0 | 0 |
| Barrage | 12 | 12 | 12 | 12 | 1 | 0 | 0 | 0 | 1 | 4 | 4 |
| Darts | 12 | 8 | 12 | 12 | 8 | 3 | 0 | 0 | 12 | 0 | 0 |
| Rotary | 12 | 12 | 12 | 12 | 3 | 0 | 0 | 0 | 12 | 4 | 0 |

The first four columns use machine-gun scouts, heavy machine-gun scouts, twin machine-gun scouts and a pair of scatterguns on the Raider frame. Gnasher, Ram and Shock use saws, rams and stun prods. The last four columns test counters outside that group. These results come from the [Riot frame and gun revision](https://github.com/cktang88/autobattler-2/commit/12dc3ea). They cover three formations (automatic, wide and packed), seeds 9127 and 9200, and a side swap for each seed. The script reports exact budgets under each row.

### Breaking shielded screens

Guard and Dynamo cost the same. Guard buys two vehicles, which helps cover a wide rush, but its pellets struggle against shields. In these four matchups Dynamo won all 48 battles. Rotary and Darts also swept the four screens. Check the supply row in the script before comparing them because their purchase prices differ.

| Riot | Warden HMG | Warden 40 mm | Aegis Wall | Bastion |
| --- | ---: | ---: | ---: | ---: |
| Guard | 8 | 0 | 3 | 2 |
| Dynamo | 12 | 12 | 12 | 12 |
| Quake | 12 | 12 | 6 | 12 |
| Barrage | 12 | 12 | 9 | 12 |
| Darts | 12 | 12 | 12 | 12 |
| Rotary | 12 | 12 | 12 | 12 |

Both Wardens carry a light shield. Bastion carries a heavy shield and twin autocannons. The same layouts, seeds and side swaps apply. To reproduce either set, run the following from the repository root.

```sh
node scripts/riot-check.ts
node scripts/riot-check.ts --shields
node scripts/riot-check.ts dynamo quake
node --test test/starter-roster.test.ts test/riot-*.test.ts
```

## Where the roles come from

[Zero-K’s unit classes](https://zero-k.info/mediawiki/Unit_classes) and its [Ripper](https://zero-k.info/mediawiki/Ripper) illustrate the counter cycle. A fast raider can pick off a skirmisher, a riot screen punishes the raiders, and the skirmisher can kite the screen. In [our opening deck](../README.md#your-first-nine-designs), Buzzsaw also scouts, Specter cloaks itself and Breacher carries the demolition charge. With no base construction phase, Field Medic handles field repairs and shields. Thunderhead supplies artillery. Skywall guards the two air options, Nightfall and Valkyrie.
