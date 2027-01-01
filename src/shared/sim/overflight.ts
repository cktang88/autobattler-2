import { MAX_FIELD_H, MAX_FIELD_W } from '../grid.ts';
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

// Deployment uses the opening pose without constructing a battle or
// advancing a weapon, so these are the only fields the airspace needs.
export type FlightUnit = Pick<SimUnit,'design'|'x'|'y'|'alive'|'flying'|'flightLift'> & {
  stats:Pick<SimUnit['stats'],'size'|'fw'|'fh'>;
};
type Roof = { unit:FlightUnit; height:number; radius:number };
type Aircraft = { unit:FlightUnit; floor:number; radius:number; cruise:number };
const cell=16, cols=Math.floor(MAX_FIELD_W/cell)+1, rows=Math.floor(MAX_FIELD_H/cell)+1;

/** Aircraft keep the horizontal pass, including its release point.
 * Index silhouettes on either side. Each samples a smooth
 * climb and descent around the highest overlapping obstacle. */
export class Overflight {
  private readonly obstacles:Roof[]=[];
  private readonly aircraft:Aircraft[]=[];
  private readonly grid:Roof[][]=[];
  private reach=0;
  private lowest=Infinity;

  add(unit:FlightUnit) {
    if(unit.flying){
      // Clearance to the lower wing at full bank, stores included.
      const {size,fw,fh}=unit.stats, jet=unit.design.mobility==='jet';
      const [drop,radius]=bellies[unit.design.chassis] ?? [.24+.12*size+.27*fw,.55*Math.max(fw,fh)];
      // Low patrols need clearance over the crest of any map. Keep
      // altitude in the sim so both guns and incoming shots track it.
      const gap=flyHeight(size,jet)+.4-drop-(jet ? 0 : .78);
      const cruise=Math.max(0,-gap), floor=Math.max(0,gap);
      if(cruise)unit.flightLift=cruise;
      this.aircraft.push({unit,floor,radius,cruise});
      this.lowest=Math.min(this.lowest,floor);
    } else {
      const roof=roofs[unit.design.mobility==='anchor' ? 'anchor' : unit.design.chassis];
      if(!roof)return;
      const [height,radius]=roof;
      this.obstacles.push({unit,height,radius});
      this.reach=Math.max(this.reach,radius+7+height);
    }
  }

  update(elapsed=DT) {
    if(!this.aircraft.length || !this.obstacles.length)return;
    for(const bucket of this.grid)if(bucket)bucket.length=0;
    for(const roof of this.obstacles){
      const u=roof.unit;
      if(!u.alive || roof.height<=this.lowest)continue;
      const k=Math.floor(u.x/cell)+cols*Math.floor(u.y/cell);
      (this.grid[k]??=[]).push(roof);
    }
    for(const {unit,floor,radius,cruise} of this.aircraft){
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
      // Hold through a gap in the line and glide down if a tower dies.
      if(lift || unit.flightLift)unit.flightLift=Math.max(lift+cruise,(unit.flightLift??0)-5*elapsed);
    }
  }
}
