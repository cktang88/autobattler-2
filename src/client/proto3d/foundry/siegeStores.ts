import {dropStore} from './dropStores.ts';
import {flakDirector} from './flakDirector.ts';
import {rocketPack} from './rocketPack.ts';
import type {Bench} from './storeMachining.ts';

export function siegeStores(t:Bench,id:'mlrs'|'cruise'|'heavybomb'|'heavyflak',far:boolean,chassis:string,aspect:number){
  if(id==='mlrs')return rocketPack(t,far,aspect);
  if(id==='heavyflak')return flakDirector(t,far);
  return dropStore(t,far,id==='heavybomb',chassis,aspect);
}
