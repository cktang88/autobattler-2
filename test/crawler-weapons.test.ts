import { test } from 'node:test';
import { sweepCrawler } from '../scripts/3d/crawler-sweep.ts';

for (const [chassis,...guns] of [
  ['goliath','avenger','cannon'], ['goliath','inferno','tesla'], ['goliath','skyfortress','heavyflak'],
  ['leviathan','siege240','siege240'], ['leviathan','missilebattery','siege240'],
  ['leviathan','clusterhow','missilebattery'],
  ['titan','annihilator','siegeplasma','cannon'], ['titan','massdriver','avenger','heavyflak'],
  ['titan','stormcore','missilebattery','cannon'],
]) test(chassis+' '+guns.join('/')+' barrels clear the deck through a full turn',()=>{
  sweepCrawler(chassis,guns);
});
