import { MAX_FIELD_H, MAX_FIELD_W } from '../grid.ts';
import { gravity } from './artillery.ts';
import { flyHeight } from './flightBank.ts';
import { DT, type SimUnit } from './types.ts';

// Enclose the fitted roof and the horizontal sweep of its shoulders,
// including gun overhang. A tug castle only borrows the Monolith's stats.
const roofs: Record<string, readonly [height:number,radius:number]> = {
  titan:[12.6,7], monolith:[13.3,5], lance:[11.2,6.4], citadel:[9.9,7.5], arachne:[7.6,5.5],
  warlord:[3.9,2.5], broodmother:[3.4,3.9], siegeplat:[3,2.6], goliath:[2.9,3.8], leviathan:[2.5,4.1],
  anchor:[7.2,6.2],
  // Lower craft used to straddle a tank at precisely trunnion height.
  // Include the raised tube, especially on the two long artillery beds.
  scorpion:[3.7,2.5], longarm:[3.3,2.3], centipede:[2.2,3.7], bastion:[2.1,2.3],
  colossus:[2.1,2.5], juggernaut:[2.5,1.9], mastiff:[1.8,2.2], monitor:[2.2,2.3],
  strider:[2.6,1.4], striker:[2.5,1.5], riot:[2.6,1.6], hunter:[2.2,1.3],
  warden:[1.65,1.1], aegis:[2,1.5], arachnid:[1.3,1.1], crab:[1.9,1.5], jackal:[1.8,1.4],
  saucer:[1.55,1.1], carriage:[1.7,1],
  scout:[.8,.6], raider:[.82,.6], mantis:[.95,1], petrel:[.57,.75],
};

// Below the aircraft origin at full gun depression and bank, with
// allowance for bob and suspension. The second coordinate covers the
// swept rotor, wing tips or outer armament through a turn.
const bellies: Record<string, readonly [drop:number,radius:number]> = {
  drone:[.50,.52], gunship:[1.1,1.6], heavyheli:[1.6,2.35],
  carrier:[2.6,4.3], dreadnought:[3.05,4.8], bomberhull:[1.5,2.1],
};

// Swept solids around the flight origin, including bank and stores.
// Air-to-air spacing needs both surfaces of the wing. The larger
// allowance for terrain under a low patrol is already in its cruise.
const profiles: Record<string, readonly [radius:number,top:number,bottom:number]> = {
  drone:[.36,.245,.36], gunship:[1.4,.85,.98], heavyheli:[2.1,1.9,1.45],
  carrier:[4,2,2.4], dreadnought:[4.5,2.6,2.85], bomberhull:[1.9,.95,1.4],
  interceptor:[.82,.48,.33], strikejet:[1.43,1.03,.61],
  deltawing:[1.5,.92,.55], stratobomber:[2.35,1.4,1.04],
  strategic:[3.45,2.21,1.5], superfortress:[4.65,3.42,2.55],
};

// Deployment uses the opening pose without constructing a battle or
// advancing a weapon, so these are the only fields the airspace needs.
export type FlightUnit = Pick<SimUnit,'design'|'side'|'x'|'y'|'alive'|'flying'|'flightLift'> & {
  stats:Pick<SimUnit['stats'],'size'|'fw'|'fh'>;
};
type Roof = { unit:FlightUnit; height:number; radius:number };
type Aircraft = {
  unit:FlightUnit; floor:number; radius:number; cruise:number;
  wing:number; crown:number; keel:number; lead:number; climb:number; margin:number; velocity:number;
};
const cell=16, cols=Math.floor(MAX_FIELD_W/cell)+1, rows=Math.floor(MAX_FIELD_H/cell)+1;
const lane=6, lanesX=Math.floor(MAX_FIELD_W/lane)+1, lanesY=Math.floor(MAX_FIELD_H/lane)+1;

/** Aircraft keep the horizontal pass, including its release point.
 * Index silhouettes on either side. Each samples a smooth
 * climb and descent around the highest overlapping obstacle. */
export class Overflight {
  private readonly obstacles:Roof[]=[];
  private readonly aircraft:Aircraft[][]=[];
  private readonly traffic:Aircraft[][]=[];
  private readonly grid:Roof[][]=[];
  private readonly drones=[0,0];
  private reach=0;
  private lowest=Infinity;
  private readonly drops=new WeakMap<FlightUnit,{age:number;time:number}>();

  /** A released store inherits horizontal motion. Even after a crossing
   * disappears, keep the aircraft from descending through its own load. */
  release(unit:FlightUnit,time:number) {
    const prior=this.drops.get(unit);
    // A second bay can release while the first store is still falling.
    this.drops.set(unit,{age:0,time:prior ? Math.max(time,prior.time-prior.age) : time});
  }

  add(unit:FlightUnit) {
    if(unit.flying){
      // Clearance to the lower wing at full bank, stores included.
      const {size,fw,fh}=unit.stats, jet=unit.design.mobility==='jet';
      const [drop,radius]=bellies[unit.design.chassis] ?? [.24+.12*size+.27*fw,.55*Math.max(fw,fh)];
      // Low patrols need clearance over the crest of any map. Keep
      // altitude in the sim so both guns and incoming shots track it.
      const base=flyHeight(size,jet)+.4;
      const gap=base-drop-(jet ? 0 : .78);
      const cruise=Math.max(0,-gap), floor=Math.max(0,gap);
      if(cruise)unit.flightLift=cruise;
      if(!unit.alive)return; // a preview ghost must not reorder the formation
      // Rotorcraft hold the lower route. Resolve jets above them,
      // then break ties by registration order for the whole pass.
      // Stagger alternate drones so a long file shares two flight levels.
      const [wing,top,bottom]=profiles[unit.design.chassis] ?? [radius,drop,drop];
      const rank=jet ? size+5 : size===1 ? this.drones[unit.side]++%2 : size;
      const lead=jet ? 3 : size===1 ? .3 : 1.25;
      const margin=jet ? 8.2 : size===1 ? 2.8 : 6.4;
      (this.aircraft[rank]??=[]).push({unit,floor,radius,cruise,wing,lead,margin,
        crown:base+top,keel:base-bottom,climb:jet ? 7.5 : 3.2,velocity:-5});
      this.lowest=Math.min(this.lowest,floor);
    } else {
      const roof=roofs[unit.design.mobility==='anchor' ? 'anchor' : unit.design.chassis];
      if(!roof)return;
      const [height,radius]=roof;
      this.obstacles.push({unit,height,radius});
      this.reach=Math.max(this.reach,radius+7+height);
    }
  }

  /** Each neighbour is already at its final height for this tick.
   * Start the pull-up a little before the wings meet, allowing both
   * aircraft's travel. Reserve .1 cell for their opposing suspension. */
  private crossing(craft:Aircraft, ground:number, reach:number) {
    const {unit,wing,keel,lead}=craft;
    let extra=0;
    const x0=Math.max(0,Math.floor((unit.x-reach)/lane)), x1=Math.min(lanesX-1,Math.floor((unit.x+reach)/lane));
    const y0=Math.max(0,Math.floor((unit.y-reach)/lane)), y1=Math.min(lanesY-1,Math.floor((unit.y+reach)/lane));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const nearby=this.traffic[y*lanesX+x];
      if(!nearby)continue;
      for(const other of nearby){
        const width=lead+other.lead, outer=wing+other.wing+width;
        const d2=(unit.x-other.unit.x)**2+(unit.y-other.unit.y)**2;
        if(d2>=outer*outer)continue;
        const distance=Math.sqrt(d2);
        // strafeMove already turns jets around the sides of capital
        // ships. Follow the raised deck on a clear tangent to keep it
        // in the sights. Only climb over it on actual wing overlap.
        const steered=unit.design.mobility==='jet' && other.unit.design.mobility==='gravlift' && other.unit.stats.size>=4;
        const overlap=steered ? Math.min(1,Math.max(0,wing+other.wing-distance)) : 1;
        const rise=(other.unit.flightLift??0)-ground+(other.crown+.1-keel)*overlap*overlap*(3-2*overlap);
        if(rise<=extra)continue;
        const t=Math.min(1,(outer-distance)/(steered ? width*.5 : width));
        extra=Math.max(extra,rise*t*t*(3-2*t));
      }
    }
    return extra;
  }

  update(elapsed=DT) {
    if(!this.aircraft.length)return;
    for(const bucket of this.traffic)if(bucket)bucket.length=0;
    for(const bucket of this.grid)if(bucket)bucket.length=0;
    for(const roof of this.obstacles){
      const u=roof.unit;
      if(!u.alive || roof.height<=this.lowest)continue;
      const k=Math.floor(u.x/cell)+cols*Math.floor(u.y/cell);
      (this.grid[k]??=[]).push(roof);
    }
    let span=0;
    for(const group of this.aircraft)if(group)for(const craft of group){
      const {unit,floor,radius,cruise}=craft;
      if(!unit.alive)continue;
      const r=this.reach+radius;
      const x0=Math.max(0,Math.floor((unit.x-r)/cell)), x1=Math.min(cols-1,Math.floor((unit.x+r)/cell));
      const y0=Math.max(0,Math.floor((unit.y-r)/cell)), y1=Math.min(rows-1,Math.floor((unit.y+r)/cell));
      let lift=0;
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const bucket=this.grid[y*cols+x];
        if(!bucket)continue;
        for(const roof of bucket){
          const rise=roof.height-floor;
          if(rise<=lift)continue;
          const width=7+rise, outer=roof.radius+radius+width;
          const d2=(unit.x-roof.unit.x)**2+(unit.y-roof.unit.y)**2;
          if(d2>=outer*outer)continue;
          const t=Math.min(1,(outer-Math.sqrt(d2))/width);
          lift=Math.max(lift,rise*t*t*(3-2*t));
        }
      }
      // Bound even a long chain of neighbours relative to this craft's
      // own terrain solution. A climb limit must never lower that floor.
      const ground=lift+cruise, extent=craft.wing+craft.lead;
      const extra=span ? this.crossing(craft,ground,span+extent) : 0;
      let level=ground+Math.min(extra,craft.margin);
      const previous=unit.flightLift??0;
      if(elapsed>0){
        // Round off the crest of a crossing. A jet still pulling up
        // cannot reverse its climb in one tick as the other turns away.
        // Once clear, restore the ordinary five-cell-per-second glide.
        const store=this.drops.get(unit);
        const turning=craft.velocity>-5 || extra>0 || !!store;
        let down=Math.max(-5,craft.velocity-44*elapsed);
        if (store) {
          // Match at most the free fall during this step. The kick off
          // the rack then continues to open the gap under the wing.
          down=Math.max(down,-gravity*(store.age+elapsed*.5));
          store.age+=elapsed;
          if (store.age>=store.time) this.drops.delete(unit);
        }
        const up=Math.min(craft.climb,Math.max(2,craft.velocity+44*elapsed));
        level=Math.max(ground,Math.min(level,previous+up*elapsed),previous+down*elapsed);
        craft.velocity=turning && level>ground ? Math.min(craft.climb,(level-previous)/elapsed) : -5;
      }
      if(level || previous)unit.flightLift=elapsed ? level : Math.max(level,previous);
      const k=Math.floor(unit.y/lane)*lanesX+Math.floor(unit.x/lane);
      (this.traffic[k]??=[]).push(craft);
      span=Math.max(span,extent);
    }
  }
}
