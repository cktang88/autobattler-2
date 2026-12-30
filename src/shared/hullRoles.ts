import type { ModuleDef } from './types.ts';

// Permanent equipment follows the normal rules for stacking, cost and damage.
// It never occupies a mount, contributes weight twice or enters the parts shop.
type Equipment = Pick<ModuleDef, 'tune'|'spreadMult'|'regen'|'reactive'|'energyResist'|'deflect'|
  'shield'|'shieldAura'|'jammer'|'detect'|'fireRateAura'|'paint'|'overcharge'|
  'killRush'|'berserk'|'pack'|'reloadBonus'>;
interface Handling {
  /** Fraction of forward speed. Only applies to drives that actually reverse. */
  reverse?: number;
  /** Retreat below the inner fraction of gun reach, stop closing at the outer fraction. */
  kite?: readonly [number,number];
}
interface HullRole extends Handling {
  name: string;
  description: string;
  system?: ModuleDef;
}
function role(name:string, description:string, equipment?:Equipment, handling:Handling={}):HullRole {
  const system:ModuleDef|undefined = equipment && {
    id:'hull:'+name, name, desc:description, family:'Hull', category:'systems',
    kind:'utility', mount:'S', visual:'engine', cost:0, weight:0, ...equipment,
  };
  return {name,description,system,...handling};
}

const roles = new Map<string,HullRole>([
  // Screens and pursuit. Concentrating a pack and spreading scouts are different bets.
  ['petrel',role('Fast attack','Track 35% faster. Hold a loaded gun for 2 s to deal 32% extra damage on the opening salvo.',{tune:{traverse:.35},overcharge:{idle:2,mult:.32}},{kite:[.78,.91]})],
  ['jackal',role('Forward observer','Reveal cloaks within 35 m. Hits mark targets for +9% allied damage for 2.5 s.',{detect:7,paint:{bonus:.09,duration:2.5}},{kite:[.72,.90]})],
  ['mastiff',role('Mobile gun system','Projectiles travel 35% faster with 40% less spread. Trade 28% wheel speed for stability.',{tune:{speed:-.28,projSpeed:.35},spreadMult:.60},{reverse:.66,kite:[.69,.88]})],
  ['monitor',role('Shield ferry','Project 105 shield per ally within 20 m. The shield plant cuts hover speed by 47%.',{shieldAura:{radius:4,amount:105},tune:{speed:-.47}},{kite:[.42,.61]})],
  ['scout',role('Pathfinder','Reveal cloaked contacts within 25 m. Wheels need space to turn.',{detect:5})],
  ['drone',role('Spotter','Hits mark targets for +6% allied damage for 2 s. Sacrifice 8% hull.',{tune:{hp:-.08},paint:{bonus:.06,duration:2}})],
  ['raider',role('Wolf pack','Gain 4% damage per identical ally within 20 m, up to 16%.',{pack:{per:.04,cap:.16,radius:4}},{kite:[.48,.76]})],
  ['mantis',role('Pursuit','Kills grant +30% speed and +20% fire rate for 3 s. Melee only.',{killRush:{speed:.30,fireRate:.20,duration:3}})],
  ['carriage',role('Mobile reserve','Reverse at 92% speed and turn 18% faster. Almost no armor.',{tune:{turn:.18}},{reverse:.92,kite:[.76,.91]})],
  ['hunter',role('Ambusher','Open at +32% damage. Recharge after 3 s ready. Full reverse.',{overcharge:{idle:3,mult:.32}},{reverse:1,kite:[.8,.94]})],

  // Line units. The engagement bands only apply when kiting is enabled.
  ['warden',role('Convoy guard','Regain 1.5% hull per second after 2 s safe. Repair gear costs 14% of hull HP.',{regen:.015,tune:{hp:-.14}})],
  ['striker',role('Fire support','Twin mounts fire 15% faster at the cost of 10% movement speed.',{tune:{fireRate:.15,speed:-.10}},{kite:[.74,.92]})],
  ['longarm',role('Overwatch','Reach 20% farther with one gun. Reposition sideways to maintain distance.',undefined,{kite:[.81,.95]})],
  ['aegis',role('Recovery','Repair nearby allies and project up to 65 shield per ally within 15 m.',{shieldAura:{radius:3,amount:65}})],
  ['strider',role('Picket','Detect cloaks within 40 m and swing turrets 35% faster to cover a flank.',{detect:8,tune:{traverse:.35}})],
  ['arachnid',role('Close pursuit','Strafe into the fight at +22% speed. Lose 8% range.',{tune:{speed:.22,range:-.08}},{kite:[.39,.65]})],
  ['crab',role('Breacher','Close at +22% speed. The first two explosive hull hits deal 75% less damage.',{tune:{speed:.22},reactive:2},{reverse:.42,kite:[.32,.58]})],
  ['saucer',role('Electronic escort','Break missile locks and double enemy spread against allies within 15 m.',{jammer:3},{kite:[.65,.85]})],
  ['riot',role('Swarm screen','Deflect 4 damage per non-fire hull hit. Strong against repeated light hits.',{deflect:4},{kite:[.37,.63]})],
  ['bastion',role('Line tank','Resist 22% energy damage and track targets 20% faster at close quarters.',{energyResist:.22,tune:{traverse:.2}},{kite:[.46,.76]})],
  ['colossus',role('Tank destroyer','Gain 16% range and reverse at 88% speed. Gun traverse is 25% slower.',{tune:{range:.16,traverse:-.25}},{reverse:.88,kite:[.79,.94]})],
  ['warlord',role('Last stand','Below half hull, deal 30% more damage. Push into contact before committing.',{berserk:{below:.5,damage:.30}},{kite:[.35,.60]})],
  ['scorpion',role('Flank sniper','Strafe at +20% speed. Hits expose the target to +10% allied damage for 3 s.',{tune:{speed:.2},paint:{bonus:.1,duration:3}},{kite:[.69,.87]})],
  ['centipede',role('Barrage train','Fire 22% faster with 10% less reach. Keep both batteries in range.',{tune:{fireRate:.22,range:-.1}},{kite:[.68,.88]})],
  ['siegeplat',role('Counterbattery','Reach 14% farther with 30% less spread. Move 18% slower.',{tune:{range:.14,speed:-.18},spreadMult:.70},{kite:[.82,.95]})],
  ['juggernaut',role('Breakwater','Absorb 380 damage with a personal shield. Hold close and reverse at 35% speed.',{shield:380},{reverse:.35,kite:[.29,.55]})],

  // Sortie duration, countermeasures and formation support differentiate aircraft.
  ['gunship',role('Gun escort','Rotate turrets 40% faster and mark targets for +8% allied damage for 2 s.',{tune:{traverse:.4},paint:{bonus:.08,duration:2}})],
  ['interceptor',role('Dogfighter','Turn 25% faster and track targets 45% faster. Light armor limits exposure.',{tune:{turn:.25,traverse:.45}})],
  ['strikejet',role('Strike fighter','Deal 18% more damage per hit with a 12% slower rate of fire.',{tune:{damage:.18,fireRate:-.12}})],
  ['deltawing',role('Fast turnaround','Turn 16% faster and cut bay reload time by 35% on returning home.',{tune:{turn:.16},reloadBonus:.35})],
  ['bomberhull',role('Low bomber','Carry 320 shield and tighten drop spread by 35%. Slow return to base.',{shield:320,spreadMult:.65})],
  ['heavyheli',role('Fire base','Grant nearby allies +12% fire rate within 25 m. Fly 12% slower.',{fireRateAura:{radius:5,bonus:.12},tune:{speed:-.12}})],
  ['stratobomber',role('Penetrator','Open at +28% damage. Recharge after 4 s ready. Cruise 10% faster.',{overcharge:{idle:4,mult:.28},tune:{speed:.10}})],
  ['strategic',role('Formation leader','Jam missiles and targeting within 25 m. Protect the formation on its approach.',{jammer:5})],
  ['superfortress',role('Flying battery','Absorb the first four explosive hits at 75% reduction. Turrets turn 30% faster.',{reactive:4,tune:{traverse:.30}})],

  // Heavy formations. A capital hull carries its systems even with only a secondary gun.
  ['goliath',role('Assault spearhead','Advance 20% faster. Each kill grants +18% speed and +20% fire rate for 4 s.',{tune:{speed:.20},killRush:{speed:.18,fireRate:.2,duration:4}},{reverse:.4,kite:[.42,.69]})],
  ['leviathan',role('Siege train','Open at +25% damage. Recharge after 4 s ready. Traverse is 20% slower.',{overcharge:{idle:4,mult:.25},tune:{traverse:-.2}},{kite:[.78,.93]})],
  ['carrier',role('Fleet escort','Shield allies within 30 m for up to 220 each. The carrier needs its own cover.',{shieldAura:{radius:6,amount:220}})],
  ['broodmother',role('Command walker','Grant allies +15% fire rate within 30 m while strafing with the line.',{fireRateAura:{radius:6,bonus:.15}},{kite:[.59,.80]})],
  ['dreadnought',role('Air cruiser','Resist 30% energy damage. Fire 12% faster but fly 15% slower.',{energyResist:.30,tune:{fireRate:.12,speed:-.15}})],
  ['titan',role('Field workshop','Repair nearby allies. Resist 18% energy damage while anchoring the line.',{energyResist:.18},{kite:[.50,.74]})],
  ['citadel',role('Fortress battery','Gain 20% range. Reverse at only 30% speed, so deploy behind a screen.',undefined,{reverse:.30,kite:[.76,.91]})],
  ['arachne',role('Mobile command','Move 20% faster and reveal cloaked contacts within 60 m. Light titan armor.',{detect:12},{kite:[.67,.86]})],
  ['lance',role('Capital sniper','Open at +40% damage. Recharge after 5 s ready. Full reverse.',{overcharge:{idle:5,mult:.40}},{reverse:1,kite:[.8,.95]})],
  ['monolith',role('Bulwark','Recover 1% hull per second after 2 s safe. Move 18% slower and hold close.',{regen:.01,tune:{speed:-.18}},{reverse:.35,kite:[.28,.52]})],
]);

const fallback:HullRole = {name:'Standard',description:''};
export function hullRole(id:string):HullRole { return roles.get(id) ?? fallback; }
