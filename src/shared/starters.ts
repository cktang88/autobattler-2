// Starter designs: seed for new players' garage and for AI decks. All must pass validateDesign
// (see test/match.test.ts).

import type { Design } from './types.ts';

// The first deployment covers the counter cycle in nine slots. Use this
// roster explicitly for resets and for garages stored in a different order.
export const STARTER_DECK: Design[] = [
  // Fast scouts reveal cloaks. The hammer drives into the line and detonates on death.
  { id: 'starter-buzzsaw', name: 'Buzzsaw', chassis: 'scout', mobility: 'wheels', mounts: ['mg'] },
  { id: 'starter-breacher', name: 'Breacher', chassis: 'crab', mobility: 'treads', mounts: ['hammer', 'plateM', 'selfdestruct'] },
  // Two Riot variants. The shotgun pair screens the ground, the AA battery guards the sky.
  { id: 'starter-riot', name: 'Riot Guard', chassis: 'riot', mobility: 'treads', mounts: ['shotgun', 'shotgun'] },
  { id: 'starter-skywall', name: 'Skywall', chassis: 'riot', mobility: 'treads', mounts: ['quad20', 'quad20'] },
  // A cloaked eight-wheeler can outrange the screen and kite the assault line.
  { id: 'starter-specter', name: 'Specter', chassis: 'mastiff', mobility: 'wheels', mounts: ['gauss', 'stealth', null] },
  { id: 'starter-thunderhead', name: 'Thunderhead', chassis: 'longarm', mobility: 'spider', mounts: ['howitzer'] },
  { id: 'starter-medic', name: 'Field Medic', chassis: 'aegis', mobility: 'halftrack', mounts: ['twin30', 'repair'] },
  // One bomber or one heavy helicopter per purchase.
  { id: 'starter-nightfall', name: 'Nightfall', chassis: 'stratobomber', mobility: 'jet', mounts: ['bombs', 'bombs', null, null] },
  { id: 'starter-valkyrie', name: 'Valkyrie', chassis: 'heavyheli', mobility: 'rotor', mounts: ['autocannon', 'autocannon', null] },
];

export const STARTER_DESIGNS: Design[] = [
  ...STARTER_DECK,
  // Complete Riot rack for the garage. Swap one into the nine-card deck
  // to answer a particular kind of swarm without spending several slots.
  { id: 'starter-dynamo', name: 'Riot Dynamo', chassis: 'riot', mobility: 'treads', mounts: ['tesla', 'tesla'] },
  { id: 'starter-quake', name: 'Riot Quake', chassis: 'riot', mobility: 'treads', mounts: ['concussion', 'concussion'] },
  { id: 'starter-rotary', name: 'Riot Rotary', chassis: 'riot', mobility: 'treads', mounts: ['minigun', 'minigun'] },
  { id: 'starter-darts', name: 'Riot Darts', chassis: 'riot', mobility: 'treads', mounts: ['flechette', 'flechette'] },
  { id: 'starter-barrage', name: 'Riot Barrage', chassis: 'riot', mobility: 'treads', mounts: ['grenade', 'grenade'] },
  // ---- cheap swarm ----
  { id: 'starter-torchbug', name: 'Torchbug', chassis: 'scout', mobility: 'wheels', mounts: ['flamer'] },
  // ---- skirmisher ----
  { id: 'starter-lancer', name: 'Lancer', chassis: 'raider', mobility: 'legs', mounts: ['laser', 'laser'] },
  { id: 'starter-hunter', name: 'Tank Hunter', chassis: 'raider', mobility: 'legs', mounts: ['atgm', 'atgm'] },
  // ---- frontline tank ----
  { id: 'starter-bulwark', name: 'Bulwark', chassis: 'warden', mobility: 'treads', mounts: ['hmg', 'plateL'] },
  // ---- anti-tank ----
  { id: 'starter-tankbuster', name: 'Tankbuster', chassis: 'longarm', mobility: 'spider', mounts: ['cannon'] },
  // ---- anti-air ----
  { id: 'starter-skyguard', name: 'Skyguard', chassis: 'warden', mobility: 'treads', mounts: ['ac40', 'sensor'] },
  // ---- artillery ----
  { id: 'starter-firestorm', name: 'Firestorm', chassis: 'striker', mobility: 'spider', mounts: ['mortar', 'mortar', null] },
  // ---- flyers ----
  { id: 'starter-kestrel', name: 'Kestrel', chassis: 'deltawing', mobility: 'jet', mounts: ['bombs', null, null] },
  { id: 'starter-viper', name: 'Viper', chassis: 'gunship', mobility: 'rotor', mounts: ['ac40', 'ac40'] },
  { id: 'starter-hornet', name: 'Hornet', chassis: 'drone', mobility: 'rotor', mounts: ['twinmg'] },
  { id: 'starter-strafer', name: 'Strafer', chassis: 'strikejet', mobility: 'jet', mounts: ['guidedrocket', 'guidedrocket', 'targeting'] },
  // ---- brawler ----
  { id: 'starter-stormcaller', name: 'Voltrider', chassis: 'striker', mobility: 'spider', mounts: ['minigun', 'minigun', 'targeting'] },
  // ---- size-3 heavies ----
  { id: 'starter-behemoth', name: 'Ironbreaker', chassis: 'colossus', mobility: 'treads', mounts: ['railgun', 'heavyrounds', 'reinforced', 'plateL'] },
  { id: 'starter-ironclad', name: 'Ironclad', chassis: 'bastion', mobility: 'treads', mounts: ['autocannon', 'autocannon', 'plateM'] },
  // ---- emplacement ----
  { id: 'starter-spire', name: 'Missile Spire', chassis: 'strider', mobility: 'legs', mounts: ['guidedrocket', 'guidedrocket', null] },
  // ---- melee: blade brawler that dives into the line ----
  { id: 'starter-ripper', name: 'Gnasher', chassis: 'mantis', mobility: 'legs', mounts: ['buzzsaw', null] },
  // ---- stealth: cloaked sniper platform ----
  { id: 'starter-shade', name: 'Shade', chassis: 'scorpion', mobility: 'spider', mounts: ['lightrail', 'stealth', 'optics'] },
  // ---- shield wall: barrier-heavy anchor of the line ----
  { id: 'starter-aegiswall', name: 'Aegis Wall', chassis: 'bastion', mobility: 'treads', mounts: ['cannon75', null, 'shieldH'] },
  // ---- support aura: command vehicle that boosts fire rate for its escorts ----
  { id: 'starter-commander', name: 'Commander', chassis: 'crab', mobility: 'treads', mounts: ['incendiary', 'uplink', 'repair'] },
  { id: 'starter-matriarch', name: 'Matriarch', chassis: 'broodmother', mobility: 'spider', mounts: ['siege240', null, null, null, null] },
  // ---- wheeled reconnaissance and fire support, repulsor escorts ----
  { id: 'starter-petrel', name: 'Petrel', chassis: 'petrel', mobility: 'hover', mounts: ['laser'] },
  { id: 'starter-jackal', name: 'Jackal', chassis: 'jackal', mobility: 'wheels', mounts: ['cannon75', null] },
  { id: 'starter-mastiff', name: 'Mastiff', chassis: 'mastiff', mobility: 'wheels', mounts: ['gauss', null, null] },
  { id: 'starter-monitor', name: 'Monitor', chassis: 'monitor', mobility: 'hover', mounts: ['plasmaorb', null, null] },
  // ---- giant (size 4): all-round assault walker ----
  { id: 'starter-juggernaut', name: 'Gargantua', chassis: 'goliath', mobility: 'megatracks', mounts: ['avenger', 'cannon', 'shieldH', 'plateM'] },
  // ---- titan (size 5): beam-armed war machine ----
  { id: 'starter-warlord', name: 'Kronos', chassis: 'titan', mobility: 'titanlegs', mounts: ['annihilator', 'siegeplasma', 'cannon', 'pointdef', 'plateM'] },
  // ---- giant bomber (size 4): strategic jet bomber, a blockbuster in the middle bay with defensive systems ----
  { id: 'starter-thunderbird', name: 'Thunderbird', chassis: 'strategic', mobility: 'jet', mounts: ['bombs', 'evasion', 'heavybomb', 'plateM', 'pointdef', 'shieldL'] },
];

/** Both aircraft and both screens can deploy at the opening tier.
 *  Retain a vehicle, a giant and a titan to unlock over a long game. */
export const TUG_STARTER_IDS = [
  'starter-buzzsaw', 'starter-riot', 'starter-skywall', 'starter-kestrel', 'starter-viper',
  'starter-thunderhead', 'starter-specter', 'starter-juggernaut', 'starter-warlord',
];
